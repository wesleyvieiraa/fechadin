import {
    extrairDiaBrasilia,
    type FiltrosFaturasAdmin,
    type ListaFaturasAdmin,
    SITUACOES_FATURA_ADMIN,
    type SituacaoFaturaAdmin,
    StatusFatura,
} from "@fechadin/shared";
import { and, asc, desc, eq, gte, lt, or, type SQL, sql } from "drizzle-orm";

import { db } from "../../db/conexao";
import { empresas, faturas } from "../../db/schema";
import { contemTexto, paginar } from "../../utils/paginacao";

const montarCondicoes = (hoje: string): Record<SituacaoFaturaAdmin, SQL | undefined> => ({
    todas: undefined,
    em_aberto: and(eq(faturas.status, StatusFatura.PENDENTE), gte(faturas.vencimento, hoje)),
    vencida: and(eq(faturas.status, StatusFatura.PENDENTE), lt(faturas.vencimento, hoje)),
    paga: eq(faturas.status, StatusFatura.PAGA),
    cancelada: eq(faturas.status, StatusFatura.CANCELADA),
    estornada: eq(faturas.status, StatusFatura.ESTORNADA),
});

const COLUNAS_ORDENACAO = { vencimento: faturas.vencimento, valor: faturas.valor_centavos };

const resumir = async (condicoes: Record<SituacaoFaturaAdmin, SQL | undefined>) => {
    const contarSe = (condicao: SQL | undefined) => {
        return sql<number>`count(*) filter (where ${condicao ?? sql`true`})`.mapWith(Number);
    };
    const somarSe = (condicao: SQL | undefined) => {
        return sql<number>`coalesce(sum(${faturas.valor_centavos}) filter (where ${condicao}), 0)`.mapWith(Number);
    };

    const [resumo] = await db
        .select({
            ...(Object.fromEntries(
                SITUACOES_FATURA_ADMIN.map((situacao) => [situacao, contarSe(condicoes[situacao])]),
            ) as Record<SituacaoFaturaAdmin, SQL<number>>),
            em_aberto_centavos: somarSe(condicoes.em_aberto),
            vencidas_centavos: somarSe(condicoes.vencida),
        })
        .from(faturas);

    const { em_aberto_centavos, vencidas_centavos, ...contagens } = resumo as Record<string, number>;

    return {
        contagens: contagens as Record<SituacaoFaturaAdmin, number>,
        em_aberto_centavos: em_aberto_centavos!,
        vencidas_centavos: vencidas_centavos!,
    };
};

/** Faturas de todas as empresas, inclusive das contas excluídas; busca pelo cliente ou pela descrição. */
export const listar = async (filtros: FiltrosFaturasAdmin, agora = new Date()): Promise<ListaFaturasAdmin> => {
    const condicoes = montarCondicoes(extrairDiaBrasilia(agora));
    const ordenar = filtros.direcao === "asc" ? asc : desc;
    const consulta = db
        .select({
            id: faturas.id,
            tipo: faturas.tipo,
            status: faturas.status,
            descricao: faturas.descricao,
            valor_centavos: faturas.valor_centavos,
            vencimento: faturas.vencimento,
            pago_em: faturas.pago_em,
            url_pagamento: faturas.url_pagamento,
            empresa_id: faturas.empresa_id,
            empresa_nome: empresas.nome,
        })
        .from(faturas)
        .leftJoin(empresas, eq(empresas.id, faturas.empresa_id))
        .where(
            and(
                condicoes[filtros.situacao],
                or(contemTexto(empresas.nome, filtros.busca), contemTexto(faturas.descricao, filtros.busca)),
            ),
        )
        .orderBy(ordenar(COLUNAS_ORDENACAO[filtros.ordenar_por]), desc(faturas.id))
        .$dynamic();

    const [pagina, resumo] = await Promise.all([paginar(consulta, filtros), resumir(condicoes)]);

    return {
        ...pagina,
        data: pagina.data.map((fatura) => ({ ...fatura, pago_em: fatura.pago_em?.toISOString() ?? null })),
        ...resumo,
    };
};
