import {
    type DadosCartao,
    extrairDiaBrasilia,
    type PagamentoCartao,
    type PixFatura,
    StatusFatura,
    TipoFatura,
} from "@fechadin/shared";

import { logger } from "../../config/logger";
import { db, type Transacao } from "../../db/conexao";
import type { CartaoTokenizado } from "../../integracoes/pagamentos/pagamentos";
import { provedorPagamento } from "../../integracoes/pagamentos/pagamentos.fabrica";
import * as MonitoramentoUtil from "../../integracoes/monitoramento/monitoramento.util";
import { ErroApi } from "../../utils/erros";
import { cifrar, decifrar } from "../../utils/seguranca";
import type { AssinaturaEmpresa } from "./assinatura.util";
import * as AssinaturaUtil from "./assinatura.util";
import * as FaturaUtil from "./fatura.util";
import * as PagamentoUtil from "./pagamento.util";

/** Cartão digitado agora e quem digitou. */
export type EntradaCartao = { cartao: DadosCartao; email: string; ip: string };

const obterTravada = async (transacao: Transacao, empresaId: string) => {
    const assinatura = await AssinaturaUtil.travar(transacao, empresaId);

    if (!assinatura) {
        throw new Error("Empresa sem assinatura.");
    }

    return assinatura;
};

const tokenizar = (assinatura: AssinaturaEmpresa, entrada: EntradaCartao): Promise<CartaoTokenizado> => {
    return provedorPagamento.tokenizarCartao({ ...entrada, cliente_id: assinatura.provedor_cliente_id! });
};

const obterSalvo = ({ provedor_cartao_token, cartao_bandeira, cartao_final }: AssinaturaEmpresa): CartaoTokenizado => {
    if (!provedor_cartao_token) {
        throw new ErroApi(422, "Não há cartão salvo. Informe os dados do cartão.");
    }

    return { token: decifrar(provedor_cartao_token), bandeira: cartao_bandeira ?? "", final: cartao_final ?? "" };
};

const definir = async (transacao: Transacao, assinatura: AssinaturaEmpresa, cartao: CartaoTokenizado) => {
    await provedorPagamento.definirCartaoAssinatura(assinatura.provedor_assinatura_id!, cartao.token);
    await AssinaturaUtil.atualizar(transacao, assinatura.id, {
        provedor_cartao_token: cifrar(cartao.token),
        cartao_bandeira: cartao.bandeira,
        cartao_final: cartao.final,
    });
};

/** Depois do dinheiro cobrado, nenhuma falha pode chegar à tela como pagamento recusado. */
const tentar = async (acao: () => Promise<unknown>, descricao: string): Promise<boolean> => {
    try {
        await acao();

        return true;
    } catch (erro) {
        logger.error({ erro }, descricao);
        MonitoramentoUtil.capturarErro(erro);

        return false;
    }
};

const usarNasProximas = (empresaId: string, cartao: CartaoTokenizado) => {
    return db.transaction(async (transacao) => {
        const assinatura = await obterTravada(transacao, empresaId);

        if (!assinatura.provedor_assinatura_id) {
            throw new Error("A recorrência terminou antes de o cartão ser salvo.");
        }

        await definir(transacao, assinatura, cartao);
    });
};

/**
 * Cobra a fatura na hora, no cartão digitado ou, sem `entrada`, no salvo. O cartão novo que paga o plano fica
 * salvo para as próximas faturas; o que paga um avulso, não. Se o efeito do pagamento falhar aqui, o aviso do
 * provedor o aplica depois.
 */
export const pagar = async (
    empresaId: string,
    faturaId: string,
    entrada: EntradaCartao | null,
): Promise<PagamentoCartao> => {
    const { cobranca, cartao, tipo } = await db.transaction(async (transacao) => {
        const assinatura = await obterTravada(transacao, empresaId);
        const fatura = await FaturaUtil.buscarPendente(transacao, empresaId, faturaId);
        const escolhido = entrada ? await tokenizar(assinatura, entrada) : obterSalvo(assinatura);

        return {
            cobranca: await provedorPagamento.pagarComCartao(fatura.provedor_cobranca_id, escolhido.token),
            cartao: escolhido,
            tipo: fatura.tipo,
        };
    });

    if (cobranca.status !== StatusFatura.PAGA) {
        return { situacao: "em_analise", cartao_salvo: false };
    }

    await tentar(() => PagamentoUtil.registrar(cobranca), "Pagamento no cartão cobrado e ainda não aplicado.");

    const cartaoSalvo =
        entrada !== null &&
        tipo === TipoFatura.ASSINATURA &&
        (await tentar(() => usarNasProximas(empresaId, cartao), "Cartão cobrado, mas não salvo para as próximas."));

    return { situacao: "paga", cartao_salvo: cartaoSalvo };
};

/** Passa a debitar as próximas faturas no cartão, sem cobrar nada agora. */
export const salvar = async (transacao: Transacao, empresaId: string, entrada: EntradaCartao) => {
    const assinatura = await obterTravada(transacao, empresaId);

    if (!assinatura.provedor_assinatura_id) {
        throw new ErroApi(422, "Assine um plano antes de cadastrar o cartão.");
    }

    const [proxima] = await FaturaUtil.listarPendentes(transacao, empresaId, TipoFatura.ASSINATURA);

    if (proxima && proxima.vencimento <= extrairDiaBrasilia(new Date())) {
        throw new ErroApi(422, "Pague a fatura em aberto com o cartão novo: ele já fica salvo para as próximas.");
    }

    await definir(transacao, assinatura, await tokenizar(assinatura, entrada));
};

/** Esquece o cartão; as próximas faturas voltam a ser pagas à mão. */
export const remover = async (transacao: Transacao, empresaId: string) => {
    const assinatura = await obterTravada(transacao, empresaId);

    if (assinatura.provedor_assinatura_id && assinatura.provedor_cartao_token) {
        await provedorPagamento.removerCartaoAssinatura(assinatura.provedor_assinatura_id);
    }

    await AssinaturaUtil.atualizar(transacao, assinatura.id, AssinaturaUtil.SEM_CARTAO);
};

export const buscarPix = async (empresaId: string, faturaId: string): Promise<PixFatura> => {
    const { provedor_cobranca_id } = await FaturaUtil.buscarPendente(db, empresaId, faturaId);

    return provedorPagamento.buscarPix(provedor_cobranca_id);
};
