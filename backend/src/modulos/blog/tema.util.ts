import type { DadosTemaBlog, TemaBlog } from "@fechadin/shared";
import { and, asc, count, eq, inArray, isNull, sql } from "drizzle-orm";

import { db, type Transacao } from "../../db/conexao";
import { blogTemas } from "../../db/schema";
import { filaIa } from "../../filas/filas";
import { ErroApi } from "../../utils/erros";

type TemaGravado = typeof blogTemas.$inferSelect;

const NA_FILA = isNull(blogTemas.usado_em);

export const montarIdJob = (temaId: string) => `blog-redacao-${temaId}`;

/** A IA já começou ou vai começar a escrever o post do tema. */
const estaGerando = async (temaId: string) => {
    const job = await filaIa.getJob(montarIdJob(temaId));

    return Boolean(job && !(await job.isFailed()));
};

export const resumir = (tema: TemaGravado) => ({
    nome: tema.titulo,
    palavra_chave: tema.palavra_chave,
    ramo: tema.ramo,
    observacoes: tema.observacoes,
});

/** Temas ainda não usados, na ordem em que viram post. */
export const listar = async (): Promise<TemaBlog[]> => {
    const temas = await db
        .select()
        .from(blogTemas)
        .where(NA_FILA)
        .orderBy(asc(blogTemas.posicao), asc(blogTemas.criado_em));

    return Promise.all(
        temas.map(async ({ id, titulo, palavra_chave, ramo, observacoes }) => ({
            id,
            titulo,
            palavra_chave,
            ramo,
            observacoes,
            gerando: await estaGerando(id),
        })),
    );
};

export const contar = async () => {
    const [contagem] = await db.select({ total: count() }).from(blogTemas).where(NA_FILA);

    return contagem!.total;
};

export const buscarPrimeiro = async () => {
    const [tema] = await db
        .select()
        .from(blogTemas)
        .where(NA_FILA)
        .orderBy(asc(blogTemas.posicao), asc(blogTemas.criado_em))
        .limit(1);

    return tema;
};

/** Trava o tema; lança `ErroApi` 404 quando não existe e 422 quando já virou post. */
export const travar = async (transacao: Transacao, temaId: string): Promise<TemaGravado> => {
    const [tema] = await transacao.select().from(blogTemas).where(eq(blogTemas.id, temaId)).for("update");

    if (!tema) {
        throw new ErroApi(404, "Tema não encontrado.");
    }

    if (tema.usado_em) {
        throw new ErroApi(422, "Este tema já virou post.");
    }

    return tema;
};

/** Entra no fim da fila. */
export const criar = async (transacao: Transacao, dados: DadosTemaBlog) => {
    const [ultimo] = await transacao
        .select({ posicao: sql<number>`coalesce(max(${blogTemas.posicao}), 0)`.mapWith(Number) })
        .from(blogTemas);
    const [tema] = await transacao
        .insert(blogTemas)
        .values({ ...dados, posicao: ultimo!.posicao + 1 })
        .returning();

    return tema!;
};

export const editar = async (transacao: Transacao, temaId: string, dados: DadosTemaBlog) => {
    const antes = await travar(transacao, temaId);
    const [depois] = await transacao.update(blogTemas).set(dados).where(eq(blogTemas.id, temaId)).returning();

    return { antes, depois: depois! };
};

export const excluir = async (transacao: Transacao, temaId: string) => {
    const tema = await travar(transacao, temaId);

    await transacao.delete(blogTemas).where(eq(blogTemas.id, temaId));

    return tema;
};

/** Grava a ordem recebida; lança 422 quando a lista não é a fila atual inteira. */
export const ordenar = async (transacao: Transacao, temaIds: string[]) => {
    const atuais = await transacao.select({ id: blogTemas.id }).from(blogTemas).where(NA_FILA).for("update");
    const recebidos = new Set(temaIds);

    if (recebidos.size !== atuais.length || atuais.some(({ id }) => !recebidos.has(id))) {
        throw new ErroApi(422, "A fila de temas mudou. Recarregue a página e tente de novo.");
    }

    const casos = temaIds.map((temaId, posicao) => sql`when ${temaId}::uuid then ${posicao + 1}::int`);

    await transacao
        .update(blogTemas)
        .set({ posicao: sql`case ${blogTemas.id} ${sql.join(casos, sql` `)} end` })
        .where(and(NA_FILA, inArray(blogTemas.id, temaIds)));
};

export const marcarUsado = async (transacao: Transacao, temaId: string, postId: string) => {
    await transacao.update(blogTemas).set({ usado_em: new Date(), post_id: postId }).where(eq(blogTemas.id, temaId));
};

/** Põe na fila da IA a escrita do post; lança 422 quando ela já está em andamento. */
export const enfileirarRedacao = async (temaId: string, nomeJob: string) => {
    if (await estaGerando(temaId)) {
        throw new ErroApi(422, "A IA já está escrevendo este post.");
    }

    // O BullMQ ignora o job novo enquanto o que falhou com o mesmo id existe.
    await filaIa.remove(montarIdJob(temaId));
    await filaIa.add(nomeJob, { tema_id: temaId }, { jobId: montarIdJob(temaId) });
};
