import type { CambioIa } from "@fechadin/shared";
import { desc } from "drizzle-orm";

import { type Db, db, type Transacao } from "../../db/conexao";
import { configuracoes, cotacoesCambio } from "../../db/schema";
import { provedorCambio } from "../../integracoes/cambio/cambio.fabrica";
import * as ConfiguracaoUtil from "../configuracoes/configuracao.util";

const FATOR_PADRAO = 1.07;

/** Cotação mais recente (`null` antes da primeira sincronização) e o fator que cobre spread e IOF. */
export const buscarAtual = async () => {
    const [[cotacao], [configuracao]] = await Promise.all([
        db
            .select({ dia: cotacoesCambio.dia, venda: cotacoesCambio.venda })
            .from(cotacoesCambio)
            .orderBy(desc(cotacoesCambio.dia))
            .limit(1),
        db.select({ fator: configuracoes.fator_cambio }).from(configuracoes),
    ]);

    return { cotacao: cotacao ?? null, fator: configuracao?.fator ?? FATOR_PADRAO };
};

const COTACOES_EXIBIDAS = 30;
const CASAS_FATOR = 10_000;

/** Fator atual e as últimas cotações, da mais recente para a mais antiga. */
export const buscarResumo = async (transacao: Db | Transacao): Promise<CambioIa> => {
    await ConfiguracaoUtil.buscar(transacao);

    const [[configuracao], cotacoes] = await Promise.all([
        transacao.select({ fator_cambio: configuracoes.fator_cambio }).from(configuracoes),
        transacao
            .select({ dia: cotacoesCambio.dia, venda: cotacoesCambio.venda })
            .from(cotacoesCambio)
            .orderBy(desc(cotacoesCambio.dia))
            .limit(COTACOES_EXIBIDAS),
    ]);

    return { fator_cambio: configuracao!.fator_cambio, cotacoes };
};

/** Grava o fator com 4 casas; vale para os próximos registros de uso, sem recalcular os já gravados. */
export const editarFator = async (transacao: Transacao, fator: number) => {
    const antes = await buscarResumo(transacao);

    await transacao.update(configuracoes).set({ fator_cambio: Math.round(fator * CASAS_FATOR) / CASAS_FATOR });

    return { antes, depois: await buscarResumo(transacao) };
};

export const sincronizar = async () => {
    const cotacao = await provedorCambio.buscarDolar();

    if (cotacao) {
        await db
            .insert(cotacoesCambio)
            .values(cotacao)
            .onConflictDoUpdate({ target: cotacoesCambio.dia, set: { venda: cotacao.venda } });
    }
};
