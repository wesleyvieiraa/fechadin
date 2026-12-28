import { type StatusUsoIa, TarefaIa } from "@fechadin/shared";
import { and, eq, isNull, notInArray } from "drizzle-orm";

import { db, type Transacao } from "../../db/conexao";
import { iaUsos, type PrecosIa } from "../../db/schema";
import * as CambioUtil from "../../modulos/cambio/cambio.util";
import type { ConsumoIa } from "./ia";
import type { ModeloIa } from "./ia-configuracao.util";

const TOKENS_POR_PRECO = 1_000_000;

/** De quem é o gasto; sem empresa, é uso interno. */
export type ContextoIa = { empresa_id: string | null; orcamento_id?: string | null };

/** Uma chamada ao modelo, com o consumo e o resultado. */
export type TentativaIa = ContextoIa & {
    tarefa: TarefaIa;
    modelo: ModeloIa;
    prompt_versao: number;
    tentativa: number;
    status: StatusUsoIa;
    consumo: ConsumoIa;
    latencia_ms: number;
    requisicao_id: string | null;
    codigo_erro: string | null;
};

export const calcularCustoUsd = (consumo: ConsumoIa, precos: PrecosIa): number => {
    const tokens =
        consumo.tokens_entrada * precos.entrada +
        consumo.tokens_saida * precos.saida +
        consumo.tokens_cache * precos.cache +
        consumo.tokens_escrita_cache * precos.escrita_cache;

    return tokens / TOKENS_POR_PRECO + (consumo.segundos_audio / 60) * precos.minuto;
};

/** Custo em reais pela PTAX e pelo fator de câmbio; `null` sem cotação. */
export const converterParaReais = (
    custoUsd: number,
    { cotacao, fator }: Awaited<ReturnType<typeof CambioUtil.buscarAtual>>,
): number | null => {
    return cotacao && custoUsd * cotacao.venda * fator;
};

/** Grava a tentativa com o custo na cotação mais recente; sem cotação, o custo em reais fica vazio. */
export const registrar = async ({ modelo, consumo, requisicao_id, ...tentativa }: TentativaIa) => {
    const cambio = await CambioUtil.buscarAtual();
    const { cotacao, fator } = cambio;
    const custoUsd = calcularCustoUsd(consumo, modelo.precos);

    await db.insert(iaUsos).values({
        ...tentativa,
        ...consumo,
        provedor: modelo.provedor,
        modelo: modelo.modelo,
        preco_snapshot: modelo.precos,
        custo_usd: custoUsd,
        cotacao_usd_brl: cotacao?.venda,
        cotacao_dia: cotacao?.dia,
        fator_cambio: fator,
        custo_brl: converterParaReais(custoUsd, cambio),
        provedor_requisicao_id: requisicao_id,
    });
};

/** Gastos que não levam a um orçamento: o embedding é quase todo da indexação do catálogo. */
const TAREFAS_SEM_ORCAMENTO: TarefaIa[] = [
    TarefaIa.CORRECAO_TEXTO,
    TarefaIa.EMBEDDING,
    TarefaIa.RESPOSTA_CATALOGO,
    TarefaIa.IMPORTACAO_CATALOGO,
];

/** Liga ao orçamento recém-criado os gastos da conversa que levaram a ele. */
export const vincularOrcamento = async (transacao: Transacao, empresaId: string, orcamentoId: string) => {
    await transacao
        .update(iaUsos)
        .set({ orcamento_id: orcamentoId })
        .where(
            and(
                eq(iaUsos.empresa_id, empresaId),
                isNull(iaUsos.orcamento_id),
                notInArray(iaUsos.tarefa, TAREFAS_SEM_ORCAMENTO),
            ),
        );
};
