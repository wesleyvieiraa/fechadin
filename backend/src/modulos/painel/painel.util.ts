import {
    ChaveFuncionalidade,
    obterInicioDoMesBrasilia,
    type Painel,
    STATUS_FECHADOS,
    TipoEventoOrcamento,
} from "@fechadin/shared";
import { and, count, eq, gte, inArray, lt, min, sql } from "drizzle-orm";

import { db } from "../../db/conexao";
import { orcamentoEventos, orcamentos } from "../../db/schema";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";

/** Conta cada orçamento no mês do primeiro evento dele, que pode ser a visita quando o envio não foi marcado. */
const contarEnviados = async (empresaId: string, inicio: Date, fim: Date) => {
    const chegadas = db
        .select({
            orcamento_id: orcamentoEventos.orcamento_id,
            chegou_em: min(orcamentoEventos.criado_em).as("chegou_em"),
        })
        .from(orcamentoEventos)
        .innerJoin(orcamentos, eq(orcamentos.id, orcamentoEventos.orcamento_id))
        .where(eq(orcamentos.empresa_id, empresaId))
        .groupBy(orcamentoEventos.orcamento_id)
        .as("chegadas");

    // A coluna calculada não sabe converter `Date`; o conversor vem da coluna de origem.
    const [limiteInicial, limiteFinal] = [inicio, fim].map((data) => sql.param(data, orcamentoEventos.criado_em));

    const [contagem] = await db
        .select({
            total: count(),
            aprovados: sql`count(*) filter (where ${inArray(orcamentos.status, STATUS_FECHADOS)})`.mapWith(Number),
        })
        .from(orcamentos)
        .innerJoin(chegadas, eq(chegadas.orcamento_id, orcamentos.id))
        .where(
            and(
                eq(orcamentos.empresa_id, empresaId),
                gte(chegadas.chegou_em, limiteInicial),
                lt(chegadas.chegou_em, limiteFinal),
            ),
        );

    return contagem!;
};

const somarFechados = async (empresaId: string, inicio: Date, fim: Date): Promise<number> => {
    const [soma] = await db
        .select({ total_centavos: sql`coalesce(sum(${orcamentos.total_centavos}), 0)`.mapWith(Number) })
        .from(orcamentoEventos)
        .innerJoin(orcamentos, eq(orcamentos.id, orcamentoEventos.orcamento_id))
        .where(
            and(
                eq(orcamentos.empresa_id, empresaId),
                eq(orcamentoEventos.tipo, TipoEventoOrcamento.APROVADO),
                gte(orcamentoEventos.criado_em, inicio),
                lt(orcamentoEventos.criado_em, fim),
            ),
        );

    return soma!.total_centavos;
};

/** Métricas do mês de `agora` em Brasília. */
export const montar = async (empresaId: string, agora = new Date()): Promise<Painel> => {
    const inicioMesAnterior = obterInicioDoMesBrasilia(agora, -1);
    const inicioMes = obterInicioDoMesBrasilia(agora);
    const inicioProximoMes = obterInicioDoMesBrasilia(agora, 1);

    const [enviados, fechadoCentavos, fechadoMesAnteriorCentavos, temLinkAprovacao] = await Promise.all([
        contarEnviados(empresaId, inicioMes, inicioProximoMes),
        somarFechados(empresaId, inicioMes, inicioProximoMes),
        somarFechados(empresaId, inicioMesAnterior, inicioMes),
        FuncionalidadeUtil.pode(db, empresaId, ChaveFuncionalidade.LINK_APROVACAO),
    ]);

    return {
        total_enviados: enviados.total,
        total_enviados_aprovados: enviados.aprovados,
        taxa_fechamento: enviados.total > 0 ? Math.round((enviados.aprovados / enviados.total) * 100) : null,
        fechado_centavos: fechadoCentavos,
        fechado_mes_anterior_centavos: fechadoMesAnteriorCentavos,
        tem_link_aprovacao: temLinkAprovacao,
    };
};
