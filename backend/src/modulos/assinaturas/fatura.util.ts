import {
    type CicloAssinatura,
    extrairDiaBrasilia,
    type Fatura,
    type FiltrosFaturas,
    obterInicioDoDiaBrasilia,
    StatusFatura,
    TipoFatura,
} from "@fechadin/shared";
import { and, asc, desc, eq, inArray } from "drizzle-orm";

import { type Db, db, type Transacao } from "../../db/conexao";
import { faturas } from "../../db/schema";
import type { CobrancaProvedor } from "../../integracoes/pagamentos/pagamentos";
import { provedorPagamento } from "../../integracoes/pagamentos/pagamentos.fabrica";
import { ErroApi } from "../../utils/erros";
import { paginar } from "../../utils/paginacao";

export type FaturaGravada = typeof faturas.$inferSelect;

/** O que a fatura cobra e o que o pagamento dela libera. */
export type Finalidade = {
    tipo: TipoFatura;
    descricao: string;
    plano_versao_id: string | null;
    ciclo: CicloAssinatura | null;
    /** Quanto o cupom tirou do valor cheio; omitido, a fatura gravada mantém o que tinha. */
    desconto_centavos?: number;
};

const COLUNAS = {
    id: faturas.id,
    tipo: faturas.tipo,
    status: faturas.status,
    descricao: faturas.descricao,
    valor_centavos: faturas.valor_centavos,
    vencimento: faturas.vencimento,
    pago_em: faturas.pago_em,
    url_pagamento: faturas.url_pagamento,
};

type FaturaLida = Omit<Fatura, "pago_em"> & { pago_em: Date | null };

const converter = (fatura: FaturaLida): Fatura => ({ ...fatura, pago_em: fatura.pago_em?.toISOString() ?? null });

const extrairCampos = ({ status, valor_centavos, vencimento, pago_em, url_pagamento }: CobrancaProvedor) => ({
    status,
    valor_centavos,
    vencimento,
    url_pagamento,
    pago_em: status === StatusFatura.PAGA ? obterInicioDoDiaBrasilia(pago_em ?? extrairDiaBrasilia(new Date())) : null,
});

/** Grava a cobrança do provedor; a que já existe recebe os dados e a finalidade novos. */
export const salvar = async (
    transacao: Transacao,
    empresaId: string,
    cobranca: CobrancaProvedor,
    finalidade: Finalidade,
) => {
    const campos = { ...extrairCampos(cobranca), ...finalidade };
    const [fatura] = await transacao
        .insert(faturas)
        .values({
            ...campos,
            empresa_id: empresaId,
            provedor: provedorPagamento.nome,
            provedor_cobranca_id: cobranca.id,
        })
        .onConflictDoUpdate({ target: [faturas.provedor, faturas.provedor_cobranca_id], set: campos })
        .returning();

    return fatura!;
};

/** Lança 404 para a fatura de outra empresa e 422 para a que não está em aberto. */
export const buscarPendente = async (transacao: Db | Transacao, empresaId: string, faturaId: string) => {
    const [fatura] = await transacao
        .select()
        .from(faturas)
        .where(
            and(
                eq(faturas.id, faturaId),
                eq(faturas.empresa_id, empresaId),
                eq(faturas.provedor, provedorPagamento.nome),
            ),
        );

    if (!fatura) {
        throw new ErroApi(404, "Fatura não encontrada.");
    }

    if (fatura.status !== StatusFatura.PENDENTE) {
        throw new ErroApi(422, "Essa fatura não está em aberto.");
    }

    return fatura;
};

/** Atualiza a fatura com o que o provedor informou, sem mudar a finalidade. */
export const sincronizar = async (transacao: Transacao, faturaId: string, cobranca: CobrancaProvedor) => {
    const { pago_em, ...campos } = extrairCampos(cobranca);

    await transacao
        .update(faturas)
        .set({ ...campos, ...(pago_em && { pago_em }) })
        .where(eq(faturas.id, faturaId));
};

export const buscarPorCobranca = async (transacao: Transacao, empresaId: string, cobrancaId: string) => {
    const [fatura] = await transacao
        .select()
        .from(faturas)
        .where(
            and(
                eq(faturas.provedor, provedorPagamento.nome),
                eq(faturas.provedor_cobranca_id, cobrancaId),
                eq(faturas.empresa_id, empresaId),
            ),
        );

    return fatura;
};

/** Faturas em aberto da empresa, da que vence antes para a que vence depois. */
export const listarPendentes = (transacao: Transacao, empresaId: string, ...tipos: TipoFatura[]) => {
    return transacao
        .select()
        .from(faturas)
        .where(
            and(
                eq(faturas.empresa_id, empresaId),
                eq(faturas.status, StatusFatura.PENDENTE),
                tipos.length > 0 ? inArray(faturas.tipo, tipos) : undefined,
            ),
        )
        .orderBy(asc(faturas.vencimento));
};

/** Última fatura de assinatura paga, a que sustenta o período atual. */
export const buscarUltimaPaga = async (transacao: Transacao, empresaId: string) => {
    const [fatura] = await transacao
        .select({ id: faturas.id })
        .from(faturas)
        .where(
            and(
                eq(faturas.empresa_id, empresaId),
                eq(faturas.status, StatusFatura.PAGA),
                eq(faturas.tipo, TipoFatura.ASSINATURA),
            ),
        )
        .orderBy(desc(faturas.vencimento))
        .limit(1);

    return fatura;
};

/** Cancela as avulsas em aberto dos tipos pedidos, no provedor e aqui. */
export const cancelarAvulsas = async (transacao: Transacao, pendentes: FaturaGravada[]) => {
    for (const { id, provedor_cobranca_id } of pendentes) {
        await provedorPagamento.cancelarCobranca(provedor_cobranca_id);
        await transacao.update(faturas).set({ status: StatusFatura.CANCELADA }).where(eq(faturas.id, id));
    }
};

/** Marca aqui o cancelamento que o provedor faz junto com a assinatura. */
export const marcarCanceladas = async (transacao: Transacao, empresaId: string) => {
    await transacao
        .update(faturas)
        .set({ status: StatusFatura.CANCELADA })
        .where(
            and(
                eq(faturas.empresa_id, empresaId),
                eq(faturas.status, StatusFatura.PENDENTE),
                eq(faturas.tipo, TipoFatura.ASSINATURA),
            ),
        );
};

export const listar = async (empresaId: string, filtros: FiltrosFaturas) => {
    const consulta = db
        .select(COLUNAS)
        .from(faturas)
        .where(eq(faturas.empresa_id, empresaId))
        .orderBy(desc(faturas.vencimento), desc(faturas.id))
        .$dynamic();
    const pagina = await paginar(consulta, filtros);

    return { ...pagina, data: pagina.data.map(converter) };
};

export const listarPendentesDaTela = async (empresaId: string): Promise<Fatura[]> => {
    const registros = await db
        .select(COLUNAS)
        .from(faturas)
        .where(and(eq(faturas.empresa_id, empresaId), eq(faturas.status, StatusFatura.PENDENTE)))
        .orderBy(asc(faturas.vencimento));

    return registros.map(converter);
};

/** Lança 404 para a fatura de outra empresa e 422 para a que não está em aberto. */
export const garantirPendente = async (empresaId: string, faturaId: string) => {
    const [fatura] = await db
        .select({ status: faturas.status })
        .from(faturas)
        .where(and(eq(faturas.id, faturaId), eq(faturas.empresa_id, empresaId)));

    if (!fatura) {
        throw new ErroApi(404, "Fatura não encontrada.");
    }

    if (fatura.status !== StatusFatura.PENDENTE) {
        throw new ErroApi(422, "Essa fatura não está em aberto.");
    }
};
