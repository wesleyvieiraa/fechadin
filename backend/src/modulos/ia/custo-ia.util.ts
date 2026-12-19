import {
    extrairDiaBrasilia,
    type FiltrosCustosIa,
    obterInicioDoDiaBrasilia,
    obterInicioDoMesBrasilia,
    type RelatorioCustosIa,
    StatusUsoIa,
} from "@fechadin/shared";
import { and, count, countDistinct, desc, eq, gte, inArray, isNotNull, lt, sql } from "drizzle-orm";

import { db } from "../../db/conexao";
import { assinaturas, empresas, iaUsos, orcamentos, planos, planoVersoes } from "../../db/schema";

const LIMITE_EMPRESAS = 50;
const LIMITE_ORCAMENTOS = 50;
const CENTAVOS_POR_REAL = 100;

const somaUsd = sql<number>`coalesce(sum(${iaUsos.custo_usd}), 0)`.mapWith(Number);
const somaBrl = sql<number>`coalesce(sum(${iaUsos.custo_brl}), 0)`.mapWith(Number);
const latenciaMedia = sql<number>`coalesce(round(avg(${iaUsos.latencia_ms})), 0)`.mapWith(Number);
const contarErros = sql<number>`count(*) filter (where ${iaUsos.status} = ${StatusUsoIa.ERRO})`.mapWith(Number);
const contarSucessos = sql<number>`count(*) filter (where ${iaUsos.status} <> ${StatusUsoIa.ERRO})`.mapWith(Number);
const contarFallbacks = sql<number>`count(*) filter (where ${iaUsos.status} = ${StatusUsoIa.SUCESSO_FALLBACK})`.mapWith(
    Number,
);
const contarSemCotacao = sql<number>`count(*) filter (where ${iaUsos.custo_brl} is null)`.mapWith(Number);
const diaBrasilia = sql<string>`to_char(${iaUsos.criado_em} at time zone 'America/Sao_Paulo', 'YYYY-MM-DD')`;

/** Porcentagem com uma casa; `null` quando não há base. */
const calcularPorcentagem = (parte: number, todo: number) =>
    todo === 0 ? null : Math.round((parte * 1000) / todo) / 10;

/** Dias do mês até hoje (em Brasília), no formato "2026-12-15". */
const listarDiasDoMes = (mes: string, hoje: string): string[] => {
    const dias: string[] = [];

    for (let dia = 1; dia <= 31; dia++) {
        const data = `${mes}-${String(dia).padStart(2, "0")}`;
        const valida = new Date(`${data}T12:00:00Z`).toISOString().startsWith(data);

        if (!valida || data > hoje) {
            break;
        }

        dias.push(data);
    }

    return dias;
};

/** Mensalidade que a empresa paga hoje: zero em cortesia ou sem assinatura. */
const calcularMensalidade = (assinatura: {
    cortesia: boolean | null;
    preco_personalizado_centavos: number | null;
    preco_centavos: number | null;
}) => {
    if (assinatura.cortesia) {
        return 0;
    }

    return assinatura.preco_personalizado_centavos ?? assinatura.preco_centavos ?? 0;
};

const listarPorEmpresa = async (periodo: ReturnType<typeof and>) => {
    const custos = await db
        .select({
            empresa_id: sql<string>`${iaUsos.empresa_id}`,
            custo_usd: somaUsd,
            custo_brl: somaBrl,
            orcamentos: countDistinct(iaUsos.orcamento_id),
        })
        .from(iaUsos)
        .where(and(periodo, isNotNull(iaUsos.empresa_id)))
        .groupBy(iaUsos.empresa_id)
        .orderBy(desc(somaUsd))
        .limit(LIMITE_EMPRESAS);

    if (custos.length === 0) {
        return [];
    }

    const cadastros = await db
        .select({
            id: empresas.id,
            nome: empresas.nome,
            plano: planos.nome,
            cortesia: assinaturas.cortesia,
            preco_personalizado_centavos: assinaturas.preco_personalizado_centavos,
            preco_centavos: planoVersoes.preco_centavos,
        })
        .from(empresas)
        .leftJoin(assinaturas, eq(assinaturas.empresa_id, empresas.id))
        .leftJoin(planoVersoes, eq(planoVersoes.id, assinaturas.plano_versao_id))
        .leftJoin(planos, eq(planos.id, planoVersoes.plano_id))
        .where(
            inArray(
                empresas.id,
                custos.map((custo) => custo.empresa_id),
            ),
        );
    const cadastrosPorId = new Map(cadastros.map((cadastro) => [cadastro.id, cadastro]));

    return custos.flatMap((custo) => {
        const cadastro = cadastrosPorId.get(custo.empresa_id);

        if (!cadastro) {
            return [];
        }

        const mensalidadeCentavos = calcularMensalidade(cadastro);

        return [
            {
                ...custo,
                nome: cadastro.nome,
                plano: cadastro.plano,
                mensalidade_centavos: mensalidadeCentavos,
                margem_brl: mensalidadeCentavos / CENTAVOS_POR_REAL - custo.custo_brl,
            },
        ];
    });
};

/** Custo de cada orçamento com uso de IA no período, dos mais recentes para os mais antigos. */
const listarPorOrcamento = async (periodo: ReturnType<typeof and>) => {
    const ultimoUso = sql<Date>`max(${iaUsos.criado_em})`.mapWith((valor) => new Date(valor));
    const registros = await db
        .select({
            orcamento_id: sql<string>`${iaUsos.orcamento_id}`,
            numero: orcamentos.numero,
            empresa_id: empresas.id,
            empresa: empresas.nome,
            tentativas: count(),
            fallbacks: contarFallbacks,
            custo_usd: somaUsd,
            custo_brl: somaBrl,
            ptax: sql<number | null>`max(${iaUsos.cotacao_usd_brl})`.mapWith((valor) =>
                valor === null ? null : Number(valor),
            ),
            ptax_dia: sql<string | null>`max(${iaUsos.cotacao_dia})`,
            ultimo_uso_em: ultimoUso,
        })
        .from(iaUsos)
        .innerJoin(orcamentos, eq(orcamentos.id, iaUsos.orcamento_id))
        .innerJoin(empresas, eq(empresas.id, orcamentos.empresa_id))
        .where(and(periodo, isNotNull(iaUsos.orcamento_id)))
        .groupBy(iaUsos.orcamento_id, orcamentos.numero, empresas.id, empresas.nome)
        .orderBy(desc(ultimoUso))
        .limit(LIMITE_ORCAMENTOS);

    return registros.map((registro) => ({ ...registro, ultimo_uso_em: registro.ultimo_uso_em.toISOString() }));
};

/** Gasto de IA no mês (calendário de Brasília), agrupado para os relatórios do admin. */
export const gerarRelatorio = async ({ mes }: FiltrosCustosIa, agora = new Date()): Promise<RelatorioCustosIa> => {
    const inicio = obterInicioDoDiaBrasilia(`${mes}-01`);
    const fim = obterInicioDoMesBrasilia(inicio, 1);
    const periodo = and(gte(iaUsos.criado_em, inicio), lt(iaUsos.criado_em, fim));

    const [[totais], porDia, porTarefa, porModelo, porProvedor, porEmpresa, porOrcamento] = await Promise.all([
        db
            .select({
                custo_usd: somaUsd,
                custo_brl: somaBrl,
                tentativas: count(),
                erros: contarErros,
                sem_cotacao: contarSemCotacao,
                orcamentos: countDistinct(iaUsos.orcamento_id),
            })
            .from(iaUsos)
            .where(periodo),
        db
            .select({ dia: diaBrasilia, custo_usd: somaUsd, custo_brl: somaBrl })
            .from(iaUsos)
            .where(periodo)
            .groupBy(diaBrasilia),
        db
            .select({
                tarefa: iaUsos.tarefa,
                tentativas: count(),
                sucessos: contarSucessos,
                fallbacks: contarFallbacks,
                latencia_media_ms: latenciaMedia,
                custo_usd: somaUsd,
                custo_brl: somaBrl,
            })
            .from(iaUsos)
            .where(periodo)
            .groupBy(iaUsos.tarefa)
            .orderBy(desc(somaUsd)),
        db
            .select({
                provedor: iaUsos.provedor,
                modelo: iaUsos.modelo,
                tentativas: count(),
                erros: contarErros,
                latencia_media_ms: latenciaMedia,
                custo_usd: somaUsd,
                custo_brl: somaBrl,
            })
            .from(iaUsos)
            .where(periodo)
            .groupBy(iaUsos.provedor, iaUsos.modelo)
            .orderBy(desc(somaUsd)),
        db
            .select({ provedor: iaUsos.provedor, tentativas: count(), custo_usd: somaUsd, custo_brl: somaBrl })
            .from(iaUsos)
            .where(periodo)
            .groupBy(iaUsos.provedor)
            .orderBy(desc(somaUsd)),
        listarPorEmpresa(periodo),
        listarPorOrcamento(periodo),
    ]);

    const custoPorDia = new Map(porDia.map((custo) => [custo.dia, custo]));

    return {
        mes,
        totais: totais!,
        por_dia: listarDiasDoMes(mes, extrairDiaBrasilia(agora)).map(
            (dia) => custoPorDia.get(dia) ?? { dia, custo_usd: 0, custo_brl: 0 },
        ),
        por_tarefa: porTarefa.map(({ sucessos, fallbacks, ...tarefa }) => ({
            ...tarefa,
            taxa_fallback: calcularPorcentagem(fallbacks, sucessos),
        })),
        por_modelo: porModelo,
        por_provedor: porProvedor,
        por_empresa: porEmpresa,
        por_orcamento: porOrcamento,
    };
};
