import {
    type Atendimento,
    AutorAtendimento,
    type ContagemAtendimentos,
    type DadosAtendimento,
    type DadosMensagemAtendimento,
    type FiltrosAtendimentos,
    type PaginaResultado,
    type ResumoAtendimento,
    StatusAtendimento,
    type UsuarioLogado,
} from "@fechadin/shared";
import { and, count, desc, eq, sql } from "drizzle-orm";

import { db, type Transacao } from "../../db/conexao";
import { atendimentos } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import { paginar } from "../../utils/paginacao";
import * as AtendimentoAnexoUtil from "./atendimento-anexo.util";
import * as AtendimentoMensagemUtil from "./atendimento-mensagem.util";

type Autor = Pick<UsuarioLogado, "id" | "empresa_id">;

const consultarResumos = () => {
    const datas = AtendimentoMensagemUtil.montarDatas();
    const naoLido = sql<boolean>`coalesce(${datas.ultima_suporte_em} > coalesce(${atendimentos.cliente_leu_em}, '-infinity'), false)`;

    const consulta = db
        .select({
            id: atendimentos.id,
            tipo: atendimentos.tipo,
            status: atendimentos.status,
            assunto: atendimentos.assunto,
            nao_lido: naoLido,
            ultima_mensagem_em: datas.ultima_em,
            criado_em: atendimentos.criado_em,
        })
        .from(atendimentos)
        .innerJoin(datas, eq(datas.atendimento_id, atendimentos.id))
        .$dynamic();

    return { consulta, datas, naoLido };
};

type RegistroResumo = Awaited<ReturnType<typeof consultarResumos>["consulta"]>[number];

const montarResumo = ({ ultima_mensagem_em, criado_em, ...atendimento }: RegistroResumo): ResumoAtendimento => ({
    ...atendimento,
    ultima_mensagem_em: (ultima_mensagem_em ?? criado_em).toISOString(),
    criado_em: criado_em.toISOString(),
});

/** Da conversa mexida por último para a mais antiga. */
export const listar = async (
    empresaId: string,
    filtros: FiltrosAtendimentos,
): Promise<PaginaResultado<ResumoAtendimento>> => {
    const { consulta, datas } = consultarResumos();
    const pagina = await paginar(
        consulta.where(eq(atendimentos.empresa_id, empresaId)).orderBy(desc(datas.ultima_em), desc(atendimentos.id)),
        filtros,
    );

    return { ...pagina, data: pagina.data.map(montarResumo) };
};

/** Quantos atendimentos têm resposta que a empresa ainda não abriu. */
export const contarNaoLidos = async (empresaId: string): Promise<ContagemAtendimentos> => {
    const { datas, naoLido } = consultarResumos();
    const [contagem] = await db
        .select({ nao_lidos: count() })
        .from(atendimentos)
        .innerJoin(datas, eq(datas.atendimento_id, atendimentos.id))
        .where(and(eq(atendimentos.empresa_id, empresaId), naoLido));

    return { nao_lidos: contagem!.nao_lidos };
};

/** Lança `ErroApi` 404 quando o atendimento não é da empresa. */
export const buscar = async (empresaId: string, atendimentoId: string): Promise<Atendimento> => {
    const { consulta } = consultarResumos();
    const [atendimento] = await consulta.where(
        and(eq(atendimentos.id, atendimentoId), eq(atendimentos.empresa_id, empresaId)),
    );

    if (!atendimento) {
        throw new ErroApi(404, "Atendimento não encontrado.");
    }

    return {
        ...montarResumo(atendimento),
        mensagens: await AtendimentoMensagemUtil.listar(atendimentoId, { comNomeSuporte: false }),
    };
};

/** Guarda os anexos, executa a gravação numa transação e apaga os anexos se ela falhar. */
const gravarComAnexos = async <Resultado>(
    empresaId: string,
    anexos: string[],
    gravar: (transacao: Transacao, chaves: string[]) => Promise<Resultado>,
): Promise<Resultado> => {
    const chaves = await AtendimentoAnexoUtil.enviar(empresaId, anexos);

    try {
        return await db.transaction((transacao) => gravar(transacao, chaves));
    } catch (erro) {
        await AtendimentoAnexoUtil.remover(chaves);

        throw erro;
    }
};

export const abrir = (autor: Autor, { tipo, assunto, mensagem, anexos }: DadosAtendimento) => {
    return gravarComAnexos(autor.empresa_id, anexos, async (transacao, chaves) => {
        const [atendimento] = await transacao
            .insert(atendimentos)
            .values({ empresa_id: autor.empresa_id, usuario_id: autor.id, tipo, assunto })
            .returning({ id: atendimentos.id });
        const mensagemId = await AtendimentoMensagemUtil.inserir(
            transacao,
            {
                atendimento_id: atendimento!.id,
                autor: AutorAtendimento.CLIENTE,
                usuario_id: autor.id,
                texto: mensagem,
            },
            chaves,
        );

        return { atendimento_id: atendimento!.id, mensagem_id: mensagemId };
    });
};

/** Acrescenta a mensagem da empresa; atendimento resolvido volta para "recebido". Devolve o id da mensagem. */
export const responder = async (
    autor: Autor,
    atendimentoId: string,
    { mensagem, anexos }: DadosMensagemAtendimento,
): Promise<string> => {
    const condicao = and(eq(atendimentos.id, atendimentoId), eq(atendimentos.empresa_id, autor.empresa_id));

    if ((await db.$count(atendimentos, condicao)) === 0) {
        throw new ErroApi(404, "Atendimento não encontrado.");
    }

    return gravarComAnexos(autor.empresa_id, anexos, async (transacao, chaves) => {
        await transacao
            .update(atendimentos)
            .set({ status: StatusAtendimento.RECEBIDO })
            .where(and(condicao, eq(atendimentos.status, StatusAtendimento.RESOLVIDO)));

        return AtendimentoMensagemUtil.inserir(
            transacao,
            {
                atendimento_id: atendimentoId,
                autor: AutorAtendimento.CLIENTE,
                usuario_id: autor.id,
                texto: mensagem,
            },
            chaves,
        );
    });
};

/** Lança `ErroApi` 404 quando o atendimento não é da empresa. */
export const marcarLido = async (empresaId: string, atendimentoId: string) => {
    const [atendimento] = await db
        .update(atendimentos)
        .set({ cliente_leu_em: sql`now()` })
        .where(and(eq(atendimentos.id, atendimentoId), eq(atendimentos.empresa_id, empresaId)))
        .returning({ id: atendimentos.id });

    if (!atendimento) {
        throw new ErroApi(404, "Atendimento não encontrado.");
    }
};
