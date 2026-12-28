import { TarefaIa } from "@fechadin/shared";
import { and, asc, eq, isNull, ne, or, sql } from "drizzle-orm";

import { db } from "../../db/conexao";
import { catalogoItens, DIMENSOES_EMBEDDING, orcamentoItensIndice } from "../../db/schema";
import * as IaConfiguracaoUtil from "../../integracoes/ia/ia-configuracao.util";
import * as IaUtil from "../../integracoes/ia/ia.util";

const TEXTOS_POR_VEZ = 100;
/** Impede que um job só segure a fila com um catálogo enorme; o resto fica para a próxima rodada. */
const MAXIMO_VOLTAS = 50;

/** Modelo em uso; vetores de outro modelo são refeitos e ficam fora da busca. */
export const buscarModeloAtual = async (): Promise<string | null> => {
    const { modelos } = await IaConfiguracaoUtil.buscar(TarefaIa.EMBEDDING);

    return modelos[0]?.modelo ?? null;
};

const montarTexto = (nome: string, descricao: string) => [nome, descricao].filter(Boolean).join(". ");

/** Repete até não sobrar item sem vetor do modelo atual. */
const gerarDoCatalogo = async (empresaId: string, modeloAtual: string) => {
    for (let i = 0; i < MAXIMO_VOLTAS; i++) {
        const itens = await db
            .select({ id: catalogoItens.id, nome: catalogoItens.nome, descricao: catalogoItens.descricao })
            .from(catalogoItens)
            .where(
                and(
                    eq(catalogoItens.empresa_id, empresaId),
                    or(isNull(catalogoItens.embedding_modelo), ne(catalogoItens.embedding_modelo, modeloAtual)),
                ),
            )
            .orderBy(asc(catalogoItens.id))
            .limit(TEXTOS_POR_VEZ);

        if (itens.length === 0) {
            return;
        }

        const { vetores, modelo } = await IaUtil.gerarEmbeddings(
            itens.map(({ nome, descricao }) => montarTexto(nome, descricao)),
            DIMENSOES_EMBEDDING,
            { empresa_id: empresaId },
        );

        for (const [posicao, { id, nome, descricao }] of itens.entries()) {
            // O texto pode ter mudado enquanto o vetor era gerado: aí quem vale é a próxima volta.
            await db
                .update(catalogoItens)
                .set({
                    embedding: vetores[posicao],
                    embedding_modelo: modelo,
                    atualizado_em: sql`${catalogoItens.atualizado_em}`,
                })
                .where(
                    and(eq(catalogoItens.id, id), eq(catalogoItens.nome, nome), eq(catalogoItens.descricao, descricao)),
                );
        }

        // O reserva respondeu: insistir refaria os mesmos vetores.
        if (modelo !== modeloAtual) {
            return;
        }
    }
};

const gerarDoHistorico = async (empresaId: string, modeloAtual: string) => {
    for (let i = 0; i < MAXIMO_VOLTAS; i++) {
        const descricoes = await db
            .selectDistinct({ descricao: orcamentoItensIndice.descricao })
            .from(orcamentoItensIndice)
            .where(
                and(
                    eq(orcamentoItensIndice.empresa_id, empresaId),
                    or(
                        isNull(orcamentoItensIndice.embedding_modelo),
                        ne(orcamentoItensIndice.embedding_modelo, modeloAtual),
                    ),
                ),
            )
            .limit(TEXTOS_POR_VEZ);

        if (descricoes.length === 0) {
            return;
        }

        const { vetores, modelo } = await IaUtil.gerarEmbeddings(
            descricoes.map(({ descricao }) => descricao),
            DIMENSOES_EMBEDDING,
            { empresa_id: empresaId },
        );

        for (const [posicao, { descricao }] of descricoes.entries()) {
            await db
                .update(orcamentoItensIndice)
                .set({ embedding: vetores[posicao], embedding_modelo: modelo })
                .where(
                    and(eq(orcamentoItensIndice.empresa_id, empresaId), eq(orcamentoItensIndice.descricao, descricao)),
                );
        }

        // O reserva respondeu: insistir refaria os mesmos vetores.
        if (modelo !== modeloAtual) {
            return;
        }
    }
};

/** Gera os vetores que faltam no catálogo e no índice dos orçamentos. Lança `ErroIa` com o provedor fora do ar. */
export const gerarPendentes = async (empresaId: string) => {
    const modeloAtual = await buscarModeloAtual();

    if (modeloAtual) {
        await gerarDoCatalogo(empresaId, modeloAtual);
        await gerarDoHistorico(empresaId, modeloAtual);
    }
};
