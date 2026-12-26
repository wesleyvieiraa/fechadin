import { type PublicacaoSite, SituacaoPublicacao } from "@fechadin/shared";
import { desc, eq } from "drizzle-orm";

import { db } from "../../db/conexao";
import { administradores, blogPublicacoes } from "../../db/schema";
import { filaAgendados } from "../../filas/filas";
import { provedorPublicacaoSite } from "../../integracoes/publicacao-site/publicacao-site.fabrica";
import * as TempoRealUtil from "../../tempo-real/tempo-real.util";
import { ErroApi } from "../../utils/erros";
import * as NotificacaoAdminUtil from "../notificacoes-admin/notificacao-admin.util";

export const JOB_PUBLICAR_SITE = "blog.publicar_site";
export const JOB_ACOMPANHAR_PUBLICACAO = "blog.acompanhar_publicacao";

export type DadosAcompanhamento = { publicacao_id: string; consulta: number };

const INTERVALO_CONSULTA_MS = 20_000;
/** Cerca de 20 minutos. */
const MAXIMO_CONSULTAS = 60;

const SEM_CONFIGURACAO = "A publicação do site não está configurada no servidor.";

export const buscarUltima = async (): Promise<PublicacaoSite | null> => {
    const [registro] = await db
        .select({ publicacao: blogPublicacoes, administrador_nome: administradores.nome })
        .from(blogPublicacoes)
        .leftJoin(administradores, eq(administradores.id, blogPublicacoes.administrador_id))
        .orderBy(desc(blogPublicacoes.criado_em), desc(blogPublicacoes.id))
        .limit(1);

    if (!registro) {
        return null;
    }

    const { publicacao, administrador_nome } = registro;

    return {
        id: publicacao.id,
        situacao: publicacao.situacao,
        erro: publicacao.erro,
        administrador_nome,
        criado_em: publicacao.criado_em.toISOString(),
        concluida_em: publicacao.concluida_em?.toISOString() ?? null,
    };
};

/** Pede o deploy da landing; chame depois do commit. Sem o provedor configurado, não faz nada e devolve `false`. */
export const solicitar = async (administradorId: string): Promise<boolean> => {
    if (!provedorPublicacaoSite.configurado()) {
        return false;
    }

    const [publicacao] = await db
        .insert(blogPublicacoes)
        .values({ administrador_id: administradorId })
        .returning({ id: blogPublicacoes.id });

    await filaAgendados.add(JOB_PUBLICAR_SITE, { publicacao_id: publicacao!.id });
    TempoRealUtil.emitirParaAdmin("blog.atualizado");

    return true;
};

export const solicitarObrigatoria = async (administradorId: string) => {
    if (!(await solicitar(administradorId))) {
        throw new ErroApi(422, SEM_CONFIGURACAO);
    }
};

const buscarEmAndamento = async (publicacaoId: string) => {
    const [publicacao] = await db.select().from(blogPublicacoes).where(eq(blogPublicacoes.id, publicacaoId));

    return publicacao?.situacao === SituacaoPublicacao.EM_ANDAMENTO ? publicacao : null;
};

const encerrar = async (publicacaoId: string, erro: string | null) => {
    await db
        .update(blogPublicacoes)
        .set({
            situacao: erro ? SituacaoPublicacao.FALHOU : SituacaoPublicacao.CONCLUIDA,
            erro,
            concluida_em: new Date(),
        })
        .where(eq(blogPublicacoes.id, publicacaoId));
    TempoRealUtil.emitirParaAdmin("blog.atualizado");

    if (erro) {
        await NotificacaoAdminUtil.registrar([
            {
                tipo: "blog",
                chave: `blog:publicacao:${publicacaoId}`,
                titulo: "O site não foi publicado",
                mensagem: `${erro} O site continua com a versão anterior.`,
                dados: { caminho_blog: "/blog/posts" },
            },
        ]);
    }
};

const agendarConsulta = async (dados: DadosAcompanhamento) => {
    await filaAgendados.add(JOB_ACOMPANHAR_PUBLICACAO, dados, { delay: INTERVALO_CONSULTA_MS });
};

/** Dispara uma vez só: repetir o job depois do disparo apenas retoma o acompanhamento. */
export const disparar = async (publicacaoId: string, ultimaTentativa: boolean) => {
    const publicacao = await buscarEmAndamento(publicacaoId);

    if (!publicacao) {
        return;
    }

    if (!publicacao.disparada_em) {
        try {
            const disparadaEm = await provedorPublicacaoSite.disparar();

            await db
                .update(blogPublicacoes)
                .set({ disparada_em: disparadaEm })
                .where(eq(blogPublicacoes.id, publicacaoId));
        } catch (erro) {
            if (ultimaTentativa) {
                await encerrar(publicacaoId, (erro as Error).message);
            }

            throw erro;
        }
    }

    await agendarConsulta({ publicacao_id: publicacaoId, consulta: 1 });
};

const consultarProvedor = async (publicacao: typeof blogPublicacoes.$inferSelect) => {
    try {
        return await provedorPublicacaoSite.buscarExecucao({
            id: publicacao.provedor_execucao_id,
            desde: publicacao.disparada_em ?? publicacao.criado_em,
        });
    } catch {
        // Uma consulta que falhou não derruba o acompanhamento: a próxima tenta de novo.
        return null;
    }
};

/** Consulta o deploy e agenda a próxima consulta enquanto ele não termina. */
export const acompanhar = async ({ publicacao_id, consulta }: DadosAcompanhamento) => {
    const publicacao = await buscarEmAndamento(publicacao_id);

    if (!publicacao) {
        return;
    }

    const execucao = await consultarProvedor(publicacao);

    if (execucao && !publicacao.provedor_execucao_id) {
        await db
            .update(blogPublicacoes)
            .set({ provedor_execucao_id: execucao.id })
            .where(eq(blogPublicacoes.id, publicacao_id));
    }

    if (execucao?.situacao === "concluida") {
        return encerrar(publicacao_id, null);
    }

    if (execucao?.situacao === "cancelada") {
        const ultima = await buscarUltima();

        // O deploy mais novo cancela o anterior e leva o conteúdo dele junto.
        return encerrar(publicacao_id, ultima?.id === publicacao_id ? "A publicação foi cancelada no GitHub." : null);
    }

    if (execucao?.situacao === "falhou") {
        return encerrar(publicacao_id, "O build do site falhou. Veja o motivo no GitHub Actions.");
    }

    if (consulta >= MAXIMO_CONSULTAS) {
        return encerrar(publicacao_id, "A publicação não terminou em 20 minutos. Confira no GitHub Actions.");
    }

    await agendarConsulta({ publicacao_id, consulta: consulta + 1 });
};
