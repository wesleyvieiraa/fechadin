import {
    type FiltrosGateway,
    type ListaGateway,
    OperacaoGateway,
    type RegistroGateway,
    SITUACOES_GATEWAY,
    type SituacaoGateway,
} from "@fechadin/shared";
import { and, asc, desc, eq, gte, isNull, lt, ne, or, type SQL, sql } from "drizzle-orm";

import { db } from "../../db/conexao";
import { empresas, faturas, gatewayLogs } from "../../db/schema";
import { contemTexto, paginar } from "../../utils/paginacao";

const ANOS_GUARDADOS = 5;

const ehChamada = ne(gatewayLogs.operacao, OperacaoGateway.RECEBER_AVISO);

const CONDICOES: Record<SituacaoGateway, SQL | undefined> = {
    todas: undefined,
    aceitas: and(ehChamada, lt(gatewayLogs.status_http, 400)),
    recusadas: and(ehChamada, gte(gatewayLogs.status_http, 400), lt(gatewayLogs.status_http, 500)),
    falhas: and(ehChamada, or(isNull(gatewayLogs.status_http), gte(gatewayLogs.status_http, 500))),
    avisos: eq(gatewayLogs.operacao, OperacaoGateway.RECEBER_AVISO),
};

const COLUNAS_ORDENACAO = { criado_em: gatewayLogs.criado_em };

const contar = async (): Promise<Record<SituacaoGateway, number>> => {
    const [contagens] = await db
        .select(
            Object.fromEntries(
                SITUACOES_GATEWAY.map((situacao) => [
                    situacao,
                    sql<number>`count(*) filter (where ${CONDICOES[situacao] ?? sql`true`})`.mapWith(Number),
                ]),
            ) as Record<SituacaoGateway, SQL<number>>,
        )
        .from(gatewayLogs);

    return contagens as Record<SituacaoGateway, number>;
};

/** Chamadas ao provedor de pagamento e avisos descartados, com o cliente e a fatura quando ainda existem. */
export const listar = async (filtros: FiltrosGateway): Promise<ListaGateway> => {
    const ordenar = filtros.direcao === "asc" ? asc : desc;
    const consulta = db
        .select({
            id: gatewayLogs.id,
            provedor: gatewayLogs.provedor,
            operacao: gatewayLogs.operacao,
            empresa_id: gatewayLogs.empresa_id,
            empresa_nome: sql<string | null>`${empresas.nome}`.as("empresa_nome"),
            provedor_cobranca_id: gatewayLogs.provedor_cobranca_id,
            fatura_descricao: sql<string | null>`${faturas.descricao}`.as("fatura_descricao"),
            metodo: gatewayLogs.metodo,
            caminho: gatewayLogs.caminho,
            status_http: gatewayLogs.status_http,
            duracao_ms: gatewayLogs.duracao_ms,
            erro: gatewayLogs.erro,
            enviado: gatewayLogs.enviado,
            recebido: gatewayLogs.recebido,
            criado_em: gatewayLogs.criado_em,
        })
        .from(gatewayLogs)
        .leftJoin(empresas, eq(empresas.id, gatewayLogs.empresa_id))
        .leftJoin(
            faturas,
            and(
                eq(faturas.provedor, gatewayLogs.provedor),
                eq(faturas.provedor_cobranca_id, gatewayLogs.provedor_cobranca_id),
            ),
        )
        .where(
            and(
                CONDICOES[filtros.situacao],
                or(
                    contemTexto(empresas.nome, filtros.busca),
                    contemTexto(sql`replace(${gatewayLogs.operacao}::text, '_', ' ')`, filtros.busca),
                    contemTexto(gatewayLogs.caminho, filtros.busca),
                    contemTexto(gatewayLogs.provedor_cobranca_id, filtros.busca),
                    contemTexto(gatewayLogs.erro, filtros.busca),
                ),
            ),
        )
        .orderBy(ordenar(COLUNAS_ORDENACAO[filtros.ordenar_por]), ordenar(gatewayLogs.id))
        .$dynamic();

    const [pagina, contagens] = await Promise.all([paginar(consulta, filtros), contar()]);
    const data = pagina.data.map((registro): RegistroGateway => {
        return { ...registro, criado_em: registro.criado_em.toISOString() };
    });

    return { ...pagina, data, contagens };
};

/** Apaga os registros com mais de 5 anos; devolve quantos saíram. */
export const limpar = async (agora = new Date()): Promise<number> => {
    const limite = new Date(agora);

    limite.setUTCFullYear(limite.getUTCFullYear() - ANOS_GUARDADOS);

    const removidos = await db
        .delete(gatewayLogs)
        .where(lt(gatewayLogs.criado_em, limite))
        .returning({ id: gatewayLogs.id });

    return removidos.length;
};
