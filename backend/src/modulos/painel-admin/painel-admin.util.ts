import {
    extrairDiaBrasilia,
    obterInicioDoDiaBrasilia,
    obterInicioDoMesBrasilia,
    type PainelAdmin,
    somarDias,
    StatusAssinatura,
    StatusFatura,
    TipoEventoAssinatura,
    TipoFatura,
} from "@fechadin/shared";
import { and, count, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "../../db/conexao";
import {
    assinaturaEventos,
    assinaturas,
    empresas,
    faturas,
    iaUsos,
    orcamentoVersoes,
    planoVersoes,
} from "../../db/schema";
import * as AssinaturaSqlUtil from "../assinaturas/assinatura-sql.util";

const DIAS_GRAFICO = 30;
/** Literal na consulta: como parâmetro, o `select` e o `group by` viram expressões diferentes. */
const FUSO = sql.raw("'America/Sao_Paulo'");

/** Plano pago, sem cortesia, que já teve algum período pago. */
const pagante = and(
    eq(assinaturas.cortesia, false),
    isNotNull(assinaturas.periodo_termina_em),
    sql`coalesce(${assinaturas.preco_personalizado_centavos}, ${planoVersoes.preco_centavos}) > 0`,
);

const percentual = (parte: number, total: number) => (total > 0 ? Math.round((parte * 1000) / total) / 10 : null);

const contarSe = (condicao: ReturnType<typeof sql>) => sql<number>`count(*) filter (where ${condicao})`.mapWith(Number);

const somarSe = (condicao: ReturnType<typeof sql>) => {
    return sql<number>`coalesce(sum(${AssinaturaSqlUtil.MENSALIDADE}) filter (where ${condicao}), 0)`.mapWith(Number);
};

const resumirAssinaturas = async () => {
    const ativas = sql`${assinaturas.status} in ('ativa', 'em_atraso') and ${pagante}`;
    const inadimplentes = sql`(${assinaturas.status} = 'em_atraso'
        or (${assinaturas.status} = 'bloqueada' and ${assinaturas.bloqueio_manual_em} is null)) and ${pagante}`;
    const bloqueadas = sql`${assinaturas.status} = 'bloqueada' and ${assinaturas.bloqueio_manual_em} is null and ${pagante}`;

    const [resumo] = await db
        .select({
            mrr_centavos: somarSe(ativas),
            assinantes_ativos: contarSe(ativas),
            bloqueados: contarSe(bloqueadas),
            em_teste: contarSe(sql`${assinaturas.status} = ${StatusAssinatura.EM_TESTE}`),
            em_cortesia: contarSe(
                sql`${assinaturas.cortesia} and ${assinaturas.status} <> ${StatusAssinatura.CANCELADA}`,
            ),
            inadimplentes: contarSe(inadimplentes),
            mrr_em_risco_centavos: somarSe(inadimplentes),
        })
        .from(assinaturas)
        .innerJoin(planoVersoes, eq(planoVersoes.id, assinaturas.plano_versao_id));

    return resumo!;
};

const contarCadastros = async (inicioMes: Date) => {
    const [cadastros] = await db
        .select({
            total: count(),
            mes: contarSe(sql`${empresas.criado_em} >= ${inicioMes.toISOString()}`),
        })
        .from(empresas);

    return cadastros!;
};

/** Testes encerrados no mês e quantos desses já têm alguma fatura de assinatura paga. */
const calcularConversao = async (inicioMes: Date) => {
    const encerrados = await db
        .selectDistinct({ empresa_id: assinaturaEventos.empresa_id })
        .from(assinaturaEventos)
        .where(
            and(
                eq(assinaturaEventos.tipo, TipoEventoAssinatura.TESTE_TERMINOU),
                gte(assinaturaEventos.criado_em, inicioMes),
            ),
        );
    const empresasEncerradas = encerrados.map(({ empresa_id }) => empresa_id);

    if (empresasEncerradas.length === 0) {
        return { testes_encerrados: 0, convertidos: 0, percentual: null };
    }

    const pagantes = await db
        .selectDistinct({ empresa_id: faturas.empresa_id })
        .from(faturas)
        .where(
            and(
                inArray(faturas.empresa_id, empresasEncerradas),
                eq(faturas.tipo, TipoFatura.ASSINATURA),
                eq(faturas.status, StatusFatura.PAGA),
            ),
        );

    return {
        testes_encerrados: empresasEncerradas.length,
        convertidos: pagantes.length,
        percentual: percentual(pagantes.length, empresasEncerradas.length),
    };
};

/** Cancelamentos do mês sem reativação depois deles. */
const resumirCancelamentos = async (inicioMes: Date) => {
    const reativacao = alias(assinaturaEventos, "reativacao");

    const [cancelamentos] = await db
        .select({
            quantidade: count(),
            mrr_perdido_centavos: sql<number>`coalesce(sum(${assinaturaEventos.mensalidade_centavos}), 0)`.mapWith(
                Number,
            ),
        })
        .from(assinaturaEventos)
        .leftJoin(
            reativacao,
            and(
                eq(reativacao.empresa_id, assinaturaEventos.empresa_id),
                eq(reativacao.tipo, TipoEventoAssinatura.REATIVADA),
                gte(reativacao.criado_em, assinaturaEventos.criado_em),
            ),
        )
        .where(
            and(
                eq(assinaturaEventos.tipo, TipoEventoAssinatura.CANCELADA),
                gte(assinaturaEventos.criado_em, inicioMes),
                isNull(reativacao.id),
            ),
        );

    return cancelamentos!;
};

const somarCustoIa = async (inicioMes: Date) => {
    const [custo] = await db
        .select({ custo_brl: sql<number>`coalesce(sum(${iaUsos.custo_brl}), 0)`.mapWith(Number) })
        .from(iaUsos)
        .where(gte(iaUsos.criado_em, inicioMes));

    return custo!.custo_brl;
};

/** Contagem por dia de Brasília de uma coluna de data, a partir de `inicio`. */
const contarPorDia = async (
    tabela: typeof empresas | typeof orcamentoVersoes,
    filtro: ReturnType<typeof sql> | undefined,
    inicio: Date,
) => {
    const dia = sql<string>`to_char(${tabela.criado_em} at time zone ${FUSO}, 'YYYY-MM-DD')`;
    const linhas = await db
        .select({ dia, total: count() })
        .from(tabela)
        .where(and(gte(tabela.criado_em, inicio), filtro))
        .groupBy(dia);

    return new Map(linhas.map((linha) => [linha.dia, linha.total]));
};

export const montar = async (agora = new Date()): Promise<PainelAdmin> => {
    const inicioMes = obterInicioDoMesBrasilia(agora);
    const hoje = extrairDiaBrasilia(agora);
    const primeiroDia = somarDias(hoje, 1 - DIAS_GRAFICO);
    const inicioGrafico = obterInicioDoDiaBrasilia(primeiroDia);

    const [resumo, cadastros, conversao, cancelamentos, custoIa, cadastrosPorDia, orcamentosPorDia] = await Promise.all(
        [
            resumirAssinaturas(),
            contarCadastros(inicioMes),
            calcularConversao(inicioMes),
            resumirCancelamentos(inicioMes),
            somarCustoIa(inicioMes),
            contarPorDia(empresas, undefined, inicioGrafico),
            contarPorDia(orcamentoVersoes, sql`${orcamentoVersoes.numero} = 1`, inicioGrafico),
        ],
    );

    return {
        mrr_centavos: resumo.mrr_centavos,
        assinantes_ativos: resumo.assinantes_ativos,
        em_teste: resumo.em_teste,
        em_cortesia: resumo.em_cortesia,
        cadastros_mes: cadastros.mes,
        cadastros_total: cadastros.total,
        inadimplencia: {
            quantidade: resumo.inadimplentes,
            percentual: percentual(resumo.inadimplentes, resumo.assinantes_ativos + resumo.bloqueados),
            mrr_em_risco_centavos: resumo.mrr_em_risco_centavos,
        },
        conversao,
        cancelamentos,
        custo_ia_brl: custoIa,
        por_dia: Array.from({ length: DIAS_GRAFICO }, (_, indice) => {
            const dia = somarDias(primeiroDia, indice);

            return { dia, cadastros: cadastrosPorDia.get(dia) ?? 0, orcamentos: orcamentosPorDia.get(dia) ?? 0 };
        }),
    };
};
