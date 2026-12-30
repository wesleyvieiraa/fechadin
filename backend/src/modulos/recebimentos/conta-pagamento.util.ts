import {
    ChaveFuncionalidade,
    type DadosAtivarRecebimento,
    MetodoPagamento,
    type Recebimento,
    StatusCobranca,
    StatusContaPagamento,
} from "@fechadin/shared";
import { and, eq, isNotNull, ne } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";

import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { type Db, db, type Transacao } from "../../db/conexao";
import { cobrancas, contasPagamento, empresas } from "../../db/schema";
import { provedorSubcontas, RECEBIMENTO_DISPONIVEL } from "../../integracoes/pagamentos/subcontas.fabrica";
import { ErroApi } from "../../utils/erros";
import { cifrar, decifrar, gerarHmac } from "../../utils/seguranca";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";

const MILISSEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

/** Prazo do provedor para creditar cada parcela do cartão. */
const DIAS_CREDITO_CARTAO = 32;

export type ContaPagamento = typeof contasPagamento.$inferSelect;

/** Senha que o provedor devolve em cada aviso da conta; sai do id, então não precisa ser guardada. */
export const montarTokenAviso = (contaId: string): string => gerarHmac(`aviso-conta-pagamento:${contaId}`);

export const obterChave = ({ chave_cifrada }: Pick<ContaPagamento, "chave_cifrada">): string => decifrar(chave_cifrada);

export const buscar = async (transacao: Db | Transacao, empresaId: string): Promise<ContaPagamento | null> => {
    const [conta] = await transacao.select().from(contasPagamento).where(eq(contasPagamento.empresa_id, empresaId));

    return conta ?? null;
};

export const buscarPorId = async (contaId: string): Promise<ContaPagamento | null> => {
    const [conta] = await db.select().from(contasPagamento).where(eq(contasPagamento.id, contaId));

    return conta ?? null;
};

/** Lança 422 quando a empresa ainda não abriu a conta. */
export const exigir = async (transacao: Db | Transacao, empresaId: string): Promise<ContaPagamento> => {
    const conta = await buscar(transacao, empresaId);

    if (!conta) {
        throw new ErroApi(422, "Ative o recebimento pelo link primeiro.");
    }

    return conta;
};

const podeAtivar = async (transacao: Db | Transacao, empresaId: string): Promise<boolean> => {
    return (
        RECEBIMENTO_DISPONIVEL &&
        (await FuncionalidadeUtil.pode(transacao, empresaId, ChaveFuncionalidade.LINK_PAGAMENTO))
    );
};

/** A empresa pode fazer cobranças novas: plano com o módulo e conta aprovada. */
export const podeCobrar = async (transacao: Db | Transacao, empresaId: string): Promise<boolean> => {
    const conta = await buscar(transacao, empresaId);

    return conta?.status === StatusContaPagamento.APROVADA && (await podeAtivar(transacao, empresaId));
};

/** O provedor só aceita endereço seguro para mandar avisos; na máquina local não há um. */
const montarWebhook = (contaId: string, email: string) => {
    if (!env.API_URL?.startsWith("https://")) {
        return null;
    }

    return {
        url: new URL(`/webhooks/pagamentos/subcontas/${contaId}`, env.API_URL).href,
        token: montarTokenAviso(contaId),
        email,
    };
};

const prepararPix = async (conta: ContaPagamento) => {
    await provedorSubcontas.prepararPix(obterChave(conta)).catch((erro: unknown) => {
        logger.warn({ erro, conta_pagamento_id: conta.id }, "Chave Pix da conta de recebimento não preparada.");
    });
};

/** Consulta a situação no provedor e grava a mudança. De consultas simultâneas, só a que gravou prepara o Pix. */
export const sincronizar = async (conta: ContaPagamento) => {
    const situacao = await provedorSubcontas.consultarConta(obterChave(conta));

    if (situacao.status !== conta.status) {
        const gravadas = await db
            .update(contasPagamento)
            .set({ status: situacao.status })
            .where(and(eq(contasPagamento.id, conta.id), ne(contasPagamento.status, situacao.status)))
            .returning({ id: contasPagamento.id });

        if (gravadas.length > 0 && situacao.status === StatusContaPagamento.APROVADA) {
            await prepararPix(conta);
        }
    }

    return situacao;
};

/**
 * Abre a conta no provedor. A empresa fica travada até o fim, para dois pedidos ao mesmo tempo não abrirem duas.
 * Lança 422 quando já existe uma.
 */
export const ativar = async (empresaId: string, { aceite: _, ...dados }: DadosAtivarRecebimento) => {
    if (!(await podeAtivar(db, empresaId))) {
        throw new ErroApi(403, "Seu plano não inclui o link de pagamento.", ChaveFuncionalidade.LINK_PAGAMENTO);
    }

    const conta = await db.transaction(async (transacao) => {
        await transacao.select({ id: empresas.id }).from(empresas).where(eq(empresas.id, empresaId)).for("update");

        if (await buscar(transacao, empresaId)) {
            throw new ErroApi(422, "O recebimento pelo link já foi ativado.");
        }

        const id = uuidv7();
        const criada = await provedorSubcontas.criarConta({ ...dados, webhook: montarWebhook(id, dados.email) });
        const [gravada] = await transacao
            .insert(contasPagamento)
            .values({
                id,
                empresa_id: empresaId,
                provedor: provedorSubcontas.nome,
                provedor_conta_id: criada.conta_id,
                carteira_id: criada.carteira_id,
                chave_cifrada: cifrar(criada.chave),
                status: StatusContaPagamento.PENDENTE,
            })
            .returning();

        return gravada!;
    });

    // A conta já está gravada: se a consulta falhar, a tela mostra como pendente e consulta de novo.
    await sincronizar(conta).catch(() => undefined);
};

/** Situação para a tela. Sem resposta do provedor, sai a última situação conhecida, sem saldo nem pendências. */
export const montarResumo = async (empresaId: string): Promise<Recebimento> => {
    const [conta, podeAbrir] = await Promise.all([buscar(db, empresaId), podeAtivar(db, empresaId)]);

    if (!conta) {
        return { pode_ativar: podeAbrir, status: null, pendencias: [], saldo_centavos: null };
    }

    const { status, pendencias } =
        conta.status === StatusContaPagamento.APROVADA
            ? { status: conta.status, pendencias: [] }
            : await sincronizar(conta).catch(() => ({ status: conta.status, pendencias: [] }));
    const saldo =
        status === StatusContaPagamento.APROVADA
            ? await provedorSubcontas.consultarSaldo(obterChave(conta)).catch(() => null)
            : null;

    return { pode_ativar: podeAbrir, status, pendencias, saldo_centavos: saldo };
};

/** Dia do último crédito esperado do cartão, contado do pagamento. */
const calcularUltimoCredito = (pagoEm: string, parcelas: number) => {
    return new Date(pagoEm).getTime() + parcelas * DIAS_CREDITO_CARTAO * MILISSEGUNDOS_POR_DIA;
};

/**
 * Lança 422 enquanto há dinheiro na conta de recebimento ou a caminho dela, porque a credencial sai junto com a
 * empresa. Sem nada a receber, cancela no provedor o que ainda poderia ser pago.
 */
export const prepararExclusao = async (empresaId: string) => {
    const conta = await buscar(db, empresaId);

    if (!conta) {
        return;
    }

    const chave = obterChave(conta);
    const emitidas = await db
        .select()
        .from(cobrancas)
        .where(and(eq(cobrancas.empresa_id, empresaId), isNotNull(cobrancas.provedor_cobranca_id)));
    const aCaminho = emitidas.some(({ status, metodo, pago_em, parcelas }) => {
        return (
            status === StatusCobranca.PAGA &&
            metodo === MetodoPagamento.CARTAO &&
            calcularUltimoCredito(pago_em!, parcelas!) > Date.now()
        );
    });

    if (aCaminho) {
        throw new ErroApi(422, "Há pagamentos no cartão que ainda vão cair no seu saldo. Exclua a conta depois disso.");
    }

    if ((await provedorSubcontas.consultarSaldo(chave)) > 0) {
        throw new ErroApi(
            422,
            "Você ainda tem saldo a transferir em Receber pelo link. Transfira antes de excluir a conta.",
        );
    }

    for (const { status, provedor_cobranca_id, provedor_parcelamento_id } of emitidas) {
        if (status === StatusCobranca.PENDENTE) {
            await provedorSubcontas.cancelarCobranca(chave, {
                cobranca_id: provedor_cobranca_id!,
                parcelamento_id: provedor_parcelamento_id,
            });
        }
    }
};
