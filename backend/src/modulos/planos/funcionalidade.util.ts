import {
    type ChaveFuncionalidade,
    extrairDiaBrasilia,
    LimiteFuncionalidade,
    obterInicioDoDiaBrasilia,
    StatusAssinatura,
} from "@fechadin/shared";
import { and, count, eq, gte, sql } from "drizzle-orm";

import type { Db, Transacao } from "../../db/conexao";
import { assinaturas, orcamentos } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import * as EmpresaFuncionalidadeUtil from "./empresa-funcionalidade.util";
import * as PlanoVersaoUtil from "./plano-versao.util";

const MENSAGENS_COTA: Record<LimiteFuncionalidade, string> = {
    orcamentos_por_dia: "Você já fez os orçamentos de hoje do seu plano. Amanhã tem mais, ou mude de plano.",
    orcamentos_por_mes:
        "Você já fez os orçamentos deste mês do seu plano. Em Ajustes, Plano e faturas, dá para continuar agora.",
};

const STATUS_SEM_GERACAO: StatusAssinatura[] = [StatusAssinatura.BLOQUEADA, StatusAssinatura.CANCELADA];

/** Cotas e módulos em vigor: os do plano com as mudanças feitas só para a empresa. */
export const buscarCondicoes = async (transacao: Db | Transacao, empresaId: string) => {
    const [assinatura] = await transacao
        .select({ plano_versao_id: assinaturas.plano_versao_id })
        .from(assinaturas)
        .where(eq(assinaturas.empresa_id, empresaId));

    if (!assinatura) {
        throw new Error("Empresa sem assinatura.");
    }

    const condicoes = await PlanoVersaoUtil.buscarCondicoes(transacao, [assinatura.plano_versao_id]);

    return EmpresaFuncionalidadeUtil.aplicar(
        condicoes.get(assinatura.plano_versao_id)!,
        await EmpresaFuncionalidadeUtil.buscar(transacao, empresaId),
    );
};

/** Diz se a empresa tem a funcionalidade. */
export const pode = async (transacao: Db | Transacao, empresaId: string, chave: ChaveFuncionalidade) => {
    return (await buscarCondicoes(transacao, empresaId)).funcionalidades.includes(chave);
};

/** Começo do período da cota em Brasília: hoje ou o dia 1 do mês. */
const obterInicioPeriodo = (chave: LimiteFuncionalidade): Date => {
    const hoje = extrairDiaBrasilia(new Date());

    return obterInicioDoDiaBrasilia(
        chave === LimiteFuncionalidade.ORCAMENTOS_POR_DIA ? hoje : `${hoje.slice(0, 7)}-01`,
    );
};

/** Orçamentos que ainda cabem no período; `null` sem limite. Conta orçamentos, não versões. */
export const restante = async (transacao: Db | Transacao, empresaId: string, chave: LimiteFuncionalidade) => {
    const limite = (await buscarCondicoes(transacao, empresaId))[chave];

    if (limite === null) {
        return null;
    }

    const [uso] = await transacao
        .select({ quantidade: count() })
        .from(orcamentos)
        .where(and(eq(orcamentos.empresa_id, empresaId), gte(orcamentos.criado_em, obterInicioPeriodo(chave))));

    return Math.max(0, limite - uso!.quantidade);
};

/** Lança 403 quando a assinatura está bloqueada ou encerrada; o que já foi feito continua acessível. */
export const garantirGeracao = async (transacao: Db | Transacao, empresaId: string) => {
    const [assinatura] = await transacao
        .select({
            status: assinaturas.status,
            cota_extra: assinaturas.cota_extra,
            bloqueio_manual_em: assinaturas.bloqueio_manual_em,
        })
        .from(assinaturas)
        .where(eq(assinaturas.empresa_id, empresaId));

    if (assinatura?.bloqueio_manual_em) {
        throw new ErroApi(403, "Sua conta está bloqueada para orçamentos novos. Fale com o suporte do FechaDin.");
    }

    if (!assinatura || STATUS_SEM_GERACAO.includes(assinatura.status)) {
        throw new ErroApi(403, "Sua assinatura está parada. Regularize em Ajustes, Plano e faturas, para continuar.");
    }

    return assinatura;
};

/**
 * Lança 403 sem assinatura em vigor e 429 quando a cota acabou; devolve se o próximo orçamento sai dos
 * comprados à parte, que só completam a cota do mês.
 */
export const garantirCota = async (transacao: Transacao, empresaId: string): Promise<boolean> => {
    const { cota_extra } = await garantirGeracao(transacao, empresaId);

    if ((await restante(transacao, empresaId, LimiteFuncionalidade.ORCAMENTOS_POR_DIA)) === 0) {
        throw new ErroApi(429, MENSAGENS_COTA.orcamentos_por_dia);
    }

    const esgotouMes = (await restante(transacao, empresaId, LimiteFuncionalidade.ORCAMENTOS_POR_MES)) === 0;

    if (esgotouMes && cota_extra === 0) {
        throw new ErroApi(429, MENSAGENS_COTA.orcamentos_por_mes);
    }

    return esgotouMes;
};

/** Lança 429 quando ainda há cota, mas não para `quantidade` orçamentos; sem cota nenhuma, quem avisa é `garantirCota`. */
export const garantirCotaPara = async (transacao: Transacao, empresaId: string, quantidade: number) => {
    const { cota_extra } = await garantirGeracao(transacao, empresaId);
    const doDia = await restante(transacao, empresaId, LimiteFuncionalidade.ORCAMENTOS_POR_DIA);
    const doMes = await restante(transacao, empresaId, LimiteFuncionalidade.ORCAMENTOS_POR_MES);
    const disponiveis = Math.min(doDia ?? Infinity, doMes === null ? Infinity : doMes + cota_extra);

    if (disponiveis > 0 && disponiveis < quantidade) {
        const cabem = disponiveis === 1 ? "só mais 1 orçamento" : `só mais ${disponiveis} orçamentos`;

        throw new ErroApi(429, `No seu plano cabe ${cabem} agora. Diga qual você quer gerar, por exemplo *só o 1*.`);
    }
};

/** Confere a cota e gasta um orçamento extra quando a do mês acabou. Chame com a empresa travada. */
export const consumirCota = async (transacao: Transacao, empresaId: string) => {
    if (await garantirCota(transacao, empresaId)) {
        await transacao
            .update(assinaturas)
            .set({ cota_extra: sql`${assinaturas.cota_extra} - 1` })
            .where(eq(assinaturas.empresa_id, empresaId));
    }
};
