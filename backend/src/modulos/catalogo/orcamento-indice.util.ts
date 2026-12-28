import { StatusOrcamento, TipoEventoOrcamento } from "@fechadin/shared";
import { and, asc, eq, exists, inArray, ne, notExists, or, sql } from "drizzle-orm";

import { db } from "../../db/conexao";
import { orcamentoEventos, orcamentoItensIndice, orcamentos, orcamentoVersoes } from "../../db/schema";
import * as NomeItemUtil from "./nome-item.util";

const ORCAMENTOS_POR_VEZ = 100;

/** Situações que só existem depois de o orçamento chegar ao cliente. */
const STATUS_ENVIADOS: StatusOrcamento[] = [
    StatusOrcamento.ENVIADO,
    StatusOrcamento.VISUALIZADO,
    StatusOrcamento.APROVADO,
    StatusOrcamento.ALTERACAO_SOLICITADA,
    StatusOrcamento.PAGO_PARCIAL,
    StatusOrcamento.PAGO,
];

/** O vencido não guarda se foi enviado; quem diz é o evento. */
const foiEnviado = () => {
    return or(
        inArray(orcamentos.status, STATUS_ENVIADOS),
        and(
            eq(orcamentos.status, StatusOrcamento.EXPIRADO),
            exists(
                db
                    .select({ um: sql`1` })
                    .from(orcamentoEventos)
                    .where(
                        and(
                            eq(orcamentoEventos.orcamento_id, orcamentos.id),
                            inArray(orcamentoEventos.tipo, [
                                TipoEventoOrcamento.ENVIADO,
                                TipoEventoOrcamento.VISUALIZADO,
                            ]),
                        ),
                    ),
            ),
        ),
    );
};

const listarPendentes = (empresaId: string) => {
    return db
        .select({ orcamento_id: orcamentos.id, versao_id: orcamentoVersoes.id, conteudo: orcamentoVersoes.conteudo })
        .from(orcamentos)
        .innerJoin(
            orcamentoVersoes,
            and(eq(orcamentoVersoes.orcamento_id, orcamentos.id), eq(orcamentoVersoes.numero, orcamentos.versao_atual)),
        )
        .where(
            and(
                eq(orcamentos.empresa_id, empresaId),
                foiEnviado(),
                notExists(
                    db
                        .select({ um: sql`1` })
                        .from(orcamentoItensIndice)
                        .where(eq(orcamentoItensIndice.orcamento_versao_id, orcamentoVersoes.id)),
                ),
            ),
        )
        .orderBy(asc(orcamentos.id))
        .limit(ORCAMENTOS_POR_VEZ);
};

type VersaoPendente = Awaited<ReturnType<typeof listarPendentes>>[number];

/** Grava os itens da versão no lugar dos da anterior. */
const indexar = async (empresaId: string, { orcamento_id, versao_id, conteudo }: VersaoPendente) => {
    await db.transaction(async (transacao) => {
        const outrasVersoes = transacao
            .select({ id: orcamentoVersoes.id })
            .from(orcamentoVersoes)
            .where(and(eq(orcamentoVersoes.orcamento_id, orcamento_id), ne(orcamentoVersoes.id, versao_id)));

        await transacao
            .delete(orcamentoItensIndice)
            .where(
                and(
                    eq(orcamentoItensIndice.empresa_id, empresaId),
                    inArray(orcamentoItensIndice.orcamento_versao_id, outrasVersoes),
                ),
            );
        await transacao
            .insert(orcamentoItensIndice)
            .values(
                conteudo.itens.map((item, i) => ({
                    empresa_id: empresaId,
                    orcamento_versao_id: versao_id,
                    posicao: i,
                    numero_orcamento: conteudo.numero,
                    descricao: item.descricao,
                    descricao_normalizada: NomeItemUtil.normalizarNome(item.descricao),
                    unidade: item.unidade,
                    unidade_normalizada: NomeItemUtil.normalizarUnidade(item.unidade),
                    valor_unitario_centavos: item.valor_unitario_centavos,
                    emitido_em: new Date(conteudo.emitido_em),
                })),
            )
            .onConflictDoNothing();
    });
};

/** Copia para o índice os orçamentos enviados que ainda não estão nele. Rodar de novo não duplica nada. */
export const indexarPendentes = async (empresaId: string) => {
    let pendentes = await listarPendentes(empresaId);

    while (pendentes.length > 0) {
        for (const pendente of pendentes) {
            await indexar(empresaId, pendente);
        }

        pendentes = pendentes.length === ORCAMENTOS_POR_VEZ ? await listarPendentes(empresaId) : [];
    }
};
