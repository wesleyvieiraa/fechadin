import {
    montarCaminhoPost,
    SituacaoSugestaoPost,
    StatusPost,
    type SugestaoPost,
    TipoSugestaoPost,
} from "@fechadin/shared";
import { and, count, desc, eq, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db, type Transacao } from "../../db/conexao";
import { blogPosts, blogSugestoes } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import * as PostUtil from "./post.util";

type SugestaoGravada = typeof blogSugestoes.$inferSelect;

const INTERVALO_MAXIMO_MESES = 24;

const postDestino = alias(blogPosts, "post_destino");

const consultar = async (condicao: SQL | undefined): Promise<SugestaoPost[]> => {
    const registros = await db
        .select({ sugestao: blogSugestoes, post: blogPosts, destino: postDestino })
        .from(blogSugestoes)
        .innerJoin(blogPosts, eq(blogPosts.id, blogSugestoes.post_id))
        .leftJoin(postDestino, eq(postDestino.id, blogSugestoes.destino_id))
        .where(condicao)
        .orderBy(desc(blogSugestoes.criado_em), desc(blogSugestoes.id));

    return registros.map(({ sugestao, post, destino }) => ({
        id: sugestao.id,
        post_id: post.id,
        post_titulo: post.conteudo.titulo,
        post_endereco: post.endereco,
        tipo: sugestao.tipo,
        situacao: sugestao.situacao,
        motivo: sugestao.motivo,
        trecho: sugestao.trecho,
        conteudo: sugestao.conteudo,
        afirmacoes: sugestao.afirmacoes,
        conteudo_atual: sugestao.conteudo ? (destino ?? post).conteudo_publicado : null,
        redirecionar_para: destino ? montarCaminhoPost(destino.endereco) : sugestao.redirecionar_para,
        criado_em: sugestao.criado_em.toISOString(),
    }));
};

export const listarPendentes = () => consultar(eq(blogSugestoes.situacao, SituacaoSugestaoPost.PENDENTE));

const condicaoPendente = (postId: string) => {
    return and(eq(blogSugestoes.post_id, postId), eq(blogSugestoes.situacao, SituacaoSugestaoPost.PENDENTE));
};

export const buscarPendente = async (postId: string): Promise<SugestaoPost | null> => {
    const [sugestao] = await consultar(condicaoPendente(postId));

    return sugestao ?? null;
};

export const contarPendentes = async () => {
    const [contagem] = await db
        .select({ total: count() })
        .from(blogSugestoes)
        .where(eq(blogSugestoes.situacao, SituacaoSugestaoPost.PENDENTE));

    return contagem!.total;
};

/** Data da última sugestão, qualquer que tenha sido a decisão. */
export const buscarUltimaData = async (): Promise<Date | null> => {
    const [ultima] = await db
        .select({ criado_em: blogSugestoes.criado_em })
        .from(blogSugestoes)
        .orderBy(desc(blogSugestoes.criado_em))
        .limit(1);

    return ultima?.criado_em ?? null;
};

/** Fecha como recusadas as sugestões de um post que mudou por outro caminho. */
export const encerrarPendentes = async (transacao: Transacao, postId: string) => {
    await transacao
        .update(blogSugestoes)
        .set({ situacao: SituacaoSugestaoPost.RECUSADA, decidida_em: new Date() })
        .where(condicaoPendente(postId));
};

const travarPendente = async (transacao: Transacao, sugestaoId: string): Promise<SugestaoGravada> => {
    const [sugestao] = await transacao
        .select()
        .from(blogSugestoes)
        .where(eq(blogSugestoes.id, sugestaoId))
        .for("update");

    if (!sugestao) {
        throw new ErroApi(404, "Sugestão não encontrada.");
    }

    if (sugestao.situacao !== SituacaoSugestaoPost.PENDENTE) {
        throw new ErroApi(422, "Esta sugestão já foi decidida.");
    }

    return sugestao;
};

const decidir = async (transacao: Transacao, sugestaoId: string, situacao: SituacaoSugestaoPost) => {
    await transacao
        .update(blogSugestoes)
        .set({ situacao, decidida_em: new Date() })
        .where(eq(blogSugestoes.id, sugestaoId));
};

/** Lança 422 quando o texto da sugestão cobriria uma edição que ainda não foi ao ar. */
const travarSemAlteracoes = async (transacao: Transacao, postId: string) => {
    const post = await PostUtil.travar(transacao, postId);
    const [registro] = await transacao
        .select({ tem_alteracoes: PostUtil.TEM_ALTERACOES })
        .from(blogPosts)
        .where(eq(blogPosts.id, postId));

    if (post.status !== StatusPost.PUBLICADO) {
        throw new ErroApi(422, `O post "${post.conteudo.titulo}" não está mais no site.`);
    }

    if (registro?.tem_alteracoes) {
        throw new ErroApi(
            422,
            `O post "${post.conteudo.titulo}" tem alterações não publicadas. Publique ou descarte antes.`,
        );
    }

    return post;
};

const juntar = async (transacao: Transacao, sugestao: SugestaoGravada) => {
    if (!sugestao.destino_id || !sugestao.conteudo) {
        throw new ErroApi(422, "O outro post não existe mais. Recuse a sugestão.");
    }

    const destino = await travarSemAlteracoes(transacao, sugestao.destino_id);

    if (destino.modificado_em && destino.modificado_em > sugestao.criado_em) {
        throw new ErroApi(422, `O post "${destino.conteudo.titulo}" mudou depois da sugestão. Recuse e junte à mão.`);
    }

    await PostUtil.definirConteudo(transacao, destino.id, sugestao.conteudo, []);

    const publicado = await PostUtil.publicar(transacao, destino.id);
    const arquivado = await PostUtil.arquivar(transacao, sugestao.post_id, montarCaminhoPost(destino.endereco));

    return [{ antes: destino, depois: publicado.depois }, arquivado];
};

type Mudanca = { antes: PostUtil.PostGravado; depois: PostUtil.PostGravado };

/**
 * Aplica a sugestão. Devolve os posts mudados, para a auditoria, e se o site precisa ser publicado: "atualizar" só
 * carrega o texto para edição.
 */
export const aceitar = async (
    transacao: Transacao,
    sugestaoId: string,
): Promise<{ mudancas: Mudanca[]; publicar_site: boolean; tipo: TipoSugestaoPost }> => {
    const sugestao = await travarPendente(transacao, sugestaoId);
    const { tipo } = sugestao;

    // Antes de aplicar: publicar e arquivar fecham como recusada a que ainda estiver pendente.
    await decidir(transacao, sugestaoId, SituacaoSugestaoPost.ACEITA);

    if (tipo === TipoSugestaoPost.JUNTAR) {
        return { mudancas: await juntar(transacao, sugestao), publicar_site: true, tipo };
    }

    if (tipo === TipoSugestaoPost.ARQUIVAR) {
        const mudanca = await PostUtil.arquivar(transacao, sugestao.post_id, sugestao.redirecionar_para);

        return { mudancas: [mudanca], publicar_site: true, tipo };
    }

    if (tipo === TipoSugestaoPost.ATUALIZAR && sugestao.conteudo) {
        const antes = await travarSemAlteracoes(transacao, sugestao.post_id);
        const depois = await PostUtil.definirConteudo(
            transacao,
            sugestao.post_id,
            sugestao.conteudo,
            sugestao.afirmacoes,
        );

        return { mudancas: [{ antes, depois }], publicar_site: false, tipo };
    }

    const antes = await PostUtil.travar(transacao, sugestao.post_id);
    const meses =
        tipo === TipoSugestaoPost.MANTER
            ? Math.min(antes.intervalo_revisao_meses * 2, INTERVALO_MAXIMO_MESES)
            : antes.intervalo_revisao_meses;

    return {
        mudancas: [{ antes, depois: await PostUtil.renovarPrazo(transacao, antes, meses) }],
        publicar_site: false,
        tipo,
    };
};

/** O post continua como está e volta à revisão depois do mesmo intervalo. */
export const recusar = async (transacao: Transacao, sugestaoId: string): Promise<Mudanca> => {
    const sugestao = await travarPendente(transacao, sugestaoId);
    const antes = await PostUtil.travar(transacao, sugestao.post_id);

    await decidir(transacao, sugestaoId, SituacaoSugestaoPost.RECUSADA);

    return { antes, depois: await PostUtil.renovarPrazo(transacao, antes, antes.intervalo_revisao_meses) };
};
