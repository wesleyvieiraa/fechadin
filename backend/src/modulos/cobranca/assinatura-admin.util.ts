import {
    extrairDigitos,
    type FiltrosAssinaturasAdmin,
    type ListaAssinaturasAdmin,
    PapelUsuario,
    SITUACOES_ASSINATURA_ADMIN,
    type SituacaoAssinaturaAdmin,
    StatusAssinatura,
} from "@fechadin/shared";
import { and, asc, desc, eq, or, type SQL, sql } from "drizzle-orm";

import { db } from "../../db/conexao";
import { assinaturas, empresas, planos, planoVersoes, usuarios } from "../../db/schema";
import { contemTexto, paginar } from "../../utils/paginacao";
import * as AssinaturaSqlUtil from "../assinaturas/assinatura-sql.util";

const semCortesia = (status: StatusAssinatura) => {
    return and(eq(assinaturas.status, status), eq(assinaturas.cortesia, false));
};

const CONDICOES: Record<SituacaoAssinaturaAdmin, SQL | undefined> = {
    todas: undefined,
    em_teste: semCortesia(StatusAssinatura.EM_TESTE),
    ativa: semCortesia(StatusAssinatura.ATIVA),
    em_atraso: semCortesia(StatusAssinatura.EM_ATRASO),
    bloqueada: semCortesia(StatusAssinatura.BLOQUEADA),
    cancelada: semCortesia(StatusAssinatura.CANCELADA),
    cortesia: eq(assinaturas.cortesia, true),
};

const MENSALIDADE = sql<number>`case when ${assinaturas.cortesia} then 0 else ${AssinaturaSqlUtil.MENSALIDADE} end`;

const COLUNAS_ORDENACAO = {
    cliente: sql`lower(${empresas.nome})`,
    mensalidade: MENSALIDADE,
    fim_acesso: AssinaturaSqlUtil.FIM_ACESSO,
};

const contar = async () => {
    const [contagens] = await db
        .select(
            Object.fromEntries(
                SITUACOES_ASSINATURA_ADMIN.map((situacao) => [
                    situacao,
                    sql<number>`count(*) filter (where ${CONDICOES[situacao] ?? sql`true`})`.mapWith(Number),
                ]),
            ) as Record<SituacaoAssinaturaAdmin, SQL<number>>,
        )
        .from(assinaturas);

    return contagens as Record<SituacaoAssinaturaAdmin, number>;
};

/** Assinaturas de todas as empresas; busca por nome, e-mail ou WhatsApp do cliente. */
export const listar = async (filtros: FiltrosAssinaturasAdmin): Promise<ListaAssinaturasAdmin> => {
    const ordenar = filtros.direcao === "asc" ? asc : desc;
    const consulta = db
        .select({
            empresa_id: empresas.id,
            empresa_nome: empresas.nome,
            email: usuarios.email,
            plano_nome: planos.nome,
            ciclo: assinaturas.ciclo,
            status: assinaturas.status,
            cortesia: assinaturas.cortesia,
            bloqueio_manual: sql<boolean>`${assinaturas.bloqueio_manual_em} is not null`,
            mensalidade_centavos: MENSALIDADE.mapWith(Number),
            preco_personalizado: sql<boolean>`${assinaturas.preco_personalizado_centavos} is not null`,
            fim_acesso: AssinaturaSqlUtil.FIM_ACESSO.mapWith(assinaturas.periodo_termina_em),
            cancelada_em: assinaturas.cancelada_em,
        })
        .from(assinaturas)
        .innerJoin(empresas, eq(empresas.id, assinaturas.empresa_id))
        .innerJoin(usuarios, and(eq(usuarios.empresa_id, empresas.id), eq(usuarios.papel, PapelUsuario.DONO)))
        .innerJoin(planoVersoes, eq(planoVersoes.id, assinaturas.plano_versao_id))
        .innerJoin(planos, eq(planos.id, planoVersoes.plano_id))
        .where(
            and(
                CONDICOES[filtros.situacao],
                or(
                    contemTexto(empresas.nome, filtros.busca),
                    contemTexto(usuarios.email, filtros.busca),
                    contemTexto(empresas.wa_id, extrairDigitos(filtros.busca)),
                ),
            ),
        )
        .orderBy(sql`${ordenar(COLUNAS_ORDENACAO[filtros.ordenar_por])} nulls last`, asc(empresas.id))
        .$dynamic();

    const [pagina, contagens] = await Promise.all([paginar(consulta, filtros), contar()]);

    return {
        ...pagina,
        data: pagina.data.map((assinatura) => ({
            ...assinatura,
            fim_acesso: assinatura.fim_acesso?.toISOString() ?? null,
            cancelada_em: assinatura.cancelada_em?.toISOString() ?? null,
        })),
        contagens,
    };
};
