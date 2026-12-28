import { ChaveFuncionalidade } from "@fechadin/shared";
import type { Job } from "bullmq";

import { logger } from "../../config/logger";
import { db } from "../../db/conexao";
import { assinaturas } from "../../db/schema";
import { filaIa } from "../../filas/filas";
import { ErroIa } from "../../integracoes/ia/ia";
import * as TempoRealUtil from "../../tempo-real/tempo-real.util";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";
import * as CatalogoEmbeddingUtil from "./catalogo-embedding.util";
import * as OrcamentoIndiceUtil from "./orcamento-indice.util";

export const JOB_GERAR_EMBEDDINGS = "catalogo.gerar_embeddings";
export const JOB_INDEXAR_HISTORICO = "catalogo.indexar_historico";
export const JOB_ATUALIZAR_INDICES = "catalogo.atualizar_indices";

type DadosCatalogo = { empresa_id: string };

const temCatalogo = (empresaId: string) => FuncionalidadeUtil.pode(db, empresaId, ChaveFuncionalidade.CATALOGO_IA);

const enfileirarEmbeddings = async (empresaId: string) => {
    const dados: DadosCatalogo = { empresa_id: empresaId };

    // Sem id fixo: uma mudança feita com o job anterior rodando precisa de outra rodada.
    await filaIa.add(JOB_GERAR_EMBEDDINGS, dados);
};

/** Avisa as telas abertas e refaz a busca por significado do que mudou. Chame depois do commit. */
export const avisarMudanca = async (empresaId: string) => {
    TempoRealUtil.emitirParaEmpresa(empresaId, "catalogo.atualizado");
    await enfileirarEmbeddings(empresaId);
};

/** Copia para a busca os orçamentos enviados que faltam; não faz nada fora do plano. */
export const enfileirarIndexacao = async (empresaId: string) => {
    if (await temCatalogo(empresaId)) {
        const dados: DadosCatalogo = { empresa_id: empresaId };

        await filaIa.add(JOB_INDEXAR_HISTORICO, dados);
    }
};

/** O que ficar sem vetor continua na busca por palavras e entra na próxima `processarAtualizarIndices`. */
const gerarEmbeddings = async (empresaId: string) => {
    try {
        await CatalogoEmbeddingUtil.gerarPendentes(empresaId);
    } catch (erro) {
        if (!(erro instanceof ErroIa)) {
            throw erro;
        }

        logger.warn({ empresa_id: empresaId, erro: erro.message }, "embeddings do catálogo adiados");
    }
};

export const processarGerarEmbeddings = async ({ data }: Job<DadosCatalogo>) => {
    if (await temCatalogo(data.empresa_id)) {
        await gerarEmbeddings(data.empresa_id);
    }
};

export const processarIndexarHistorico = async ({ data }: Job<DadosCatalogo>) => {
    if (await temCatalogo(data.empresa_id)) {
        await OrcamentoIndiceUtil.indexarPendentes(data.empresa_id);
        await gerarEmbeddings(data.empresa_id);
    }
};

/** Enfileira a indexação de quem tem o catálogo: cobre quem acabou de ganhar o recurso e o que falhou antes. */
export const processarAtualizarIndices = async () => {
    for (const { empresa_id } of await db.select({ empresa_id: assinaturas.empresa_id }).from(assinaturas)) {
        await enfileirarIndexacao(empresa_id);
    }
};
