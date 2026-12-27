import {
    type DadosContratacao,
    extrairDiaBrasilia,
    LimiteFuncionalidade,
    PACOTE_EXTRA,
    StatusAssinatura,
    TipoFatura,
} from "@fechadin/shared";
import { eq } from "drizzle-orm";

import type { Transacao } from "../../db/conexao";
import { empresas } from "../../db/schema";
import { provedorPagamento } from "../../integracoes/pagamentos/pagamentos.fabrica";
import { ErroApi } from "../../utils/erros";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";
import * as AssinaturaUtil from "./assinatura.util";
import * as AssinaturaEventoUtil from "./assinatura-evento.util";
import * as CupomAssinaturaUtil from "./cupom-assinatura.util";
import * as FaturaUtil from "./fatura.util";
import * as RenovacaoUtil from "./renovacao.util";

const obterTravada = async (transacao: Transacao, empresaId: string) => {
    const assinatura = await AssinaturaUtil.travar(transacao, empresaId);

    if (!assinatura) {
        throw new Error("Empresa sem assinatura.");
    }

    return assinatura;
};

/**
 * Contrata um plano pago. Dentro do teste, o plano vale já e a primeira fatura vence no dia seguinte ao fim
 * dele; fora do teste, a fatura vence hoje e o plano entra com o pagamento. Contratar de novo antes de pagar
 * substitui a escolha anterior. Fora do teste, o cartão salvo é esquecido, para nada ser cobrado sem
 * confirmação. Com `cupom`, o desconto entra já na primeira fatura; sem ele, fica o cupom que a assinatura
 * já tinha. O endereço fica só na assinatura e no provedor, sem mudar o cadastro da empresa.
 */
export const contratar = async (
    transacao: Transacao,
    empresaId: string,
    { plano_id, ciclo, documento, cupom, ...endereco }: DadosContratacao,
) => {
    const assinatura = await obterTravada(transacao, empresaId);

    if (assinatura.cortesia) {
        throw new ErroApi(422, "Seu plano é cortesia, sem cobrança. Para mudar, fale com o suporte do FechaDin.");
    }

    if (AssinaturaUtil.temPeriodoPago(assinatura)) {
        throw new ErroApi(422, "Sua assinatura já está em dia. Para mudar, use a troca de plano.");
    }

    const versao = await AssinaturaUtil.buscarVersaoContratavel(transacao, assinatura, plano_id);
    const cupomEscolhido = cupom
        ? await CupomAssinaturaUtil.buscarUtilizavel(transacao, assinatura, cupom, { versao, ciclo }, { travar: true })
        : null;
    const [empresa] = await transacao.select({ nome: empresas.nome }).from(empresas).where(eq(empresas.id, empresaId));
    const clienteId = await provedorPagamento.salvarCliente({
        id: assinatura.provedor === provedorPagamento.nome ? assinatura.provedor_cliente_id : null,
        referencia: empresaId,
        nome: empresa!.nome,
        documento,
        endereco,
    });

    const emTeste = assinatura.status === StatusAssinatura.EM_TESTE && AssinaturaUtil.temAcessoVigente(assinatura);
    const comCliente = await AssinaturaUtil.atualizar(transacao, assinatura.id, {
        ...AssinaturaUtil.SEM_MUDANCA,
        provedor_cliente_id: clienteId,
        endereco_cobranca: endereco,
        ...(emTeste
            ? { ...(await AssinaturaUtil.montarVersaoEmVigor(transacao, assinatura, versao.id)), ciclo }
            : { ...AssinaturaUtil.SEM_CARTAO, proxima_plano_versao_id: versao.id, proximo_ciclo: ciclo }),
    });

    const comCupom = cupomEscolhido
        ? await CupomAssinaturaUtil.aplicar(transacao, comCliente, cupomEscolhido)
        : comCliente;

    await RenovacaoUtil.iniciar(transacao, comCupom, {
        versao,
        ciclo,
        primeiro_vencimento: emTeste
            ? RenovacaoUtil.obterProximoVencimento(assinatura.teste_termina_em!)
            : extrairDiaBrasilia(new Date()),
    });
};

/**
 * Encerra a cobrança. O período pago e o teste seguem até o fim; quem já está sem acesso passa para o plano
 * gratuito na hora.
 */
export const cancelar = async (transacao: Transacao, empresaId: string) => {
    const original = await obterTravada(transacao, empresaId);
    const temCobranca = original.provedor_assinatura_id !== null;
    const periodoPago = AssinaturaUtil.temPeriodoPago(original);
    const semAcesso = AssinaturaUtil.obterFimAcesso(original) !== null && !AssinaturaUtil.temAcessoVigente(original);

    if (!temCobranca && !semAcesso) {
        throw new ErroApi(422, "Não há assinatura para cancelar.");
    }

    await AssinaturaEventoUtil.registrarCancelamento(transacao, original);

    const assinatura = await RenovacaoUtil.encerrar(transacao, original);

    await FaturaUtil.cancelarAvulsas(
        transacao,
        await FaturaUtil.listarPendentes(transacao, empresaId, TipoFatura.TROCA_PLANO, TipoFatura.PACOTE_EXTRA),
    );

    if (semAcesso) {
        return AssinaturaUtil.mudarParaGratuito(transacao, assinatura);
    }

    return AssinaturaUtil.atualizar(transacao, assinatura.id, {
        ...AssinaturaUtil.SEM_MUDANCA,
        ...(periodoPago ? { cancelada_em: new Date() } : { ...AssinaturaUtil.SEM_CARTAO, cancelada_em: null }),
    });
};

/** Desfaz o cancelamento enquanto o período pago não termina: o mesmo plano volta a ser cobrado no fim dele. */
export const reativar = async (transacao: Transacao, empresaId: string) => {
    const assinatura = await obterTravada(transacao, empresaId);

    if (!AssinaturaUtil.temPeriodoPago(assinatura) || assinatura.provedor_assinatura_id) {
        throw new ErroApi(422, "Não há cancelamento para desfazer.");
    }

    const reativada = await AssinaturaUtil.atualizar(transacao, assinatura.id, { cancelada_em: null });

    await AssinaturaEventoUtil.registrarReativacao(transacao, reativada);

    await RenovacaoUtil.iniciar(transacao, reativada, {
        versao: await AssinaturaUtil.buscarVersaoDaEmpresa(transacao, assinatura),
        ciclo: assinatura.ciclo,
        primeiro_vencimento: RenovacaoUtil.obterProximoVencimento(assinatura.periodo_termina_em!),
    });
};

/** Devolve a fatura do pacote; a que já está em aberto é reaproveitada. */
export const comprarPacote = async (transacao: Transacao, empresaId: string) => {
    const assinatura = await obterTravada(transacao, empresaId);
    const condicoes = await FuncionalidadeUtil.buscarCondicoes(transacao, empresaId);

    if (!AssinaturaUtil.temPeriodoPago(assinatura)) {
        throw new ErroApi(422, "O pacote extra é para quem está com um plano pago em dia.");
    }

    if (condicoes[LimiteFuncionalidade.ORCAMENTOS_POR_MES] === null) {
        throw new ErroApi(422, "Seu plano não tem limite de orçamentos no mês.");
    }

    const [aberta] = await FaturaUtil.listarPendentes(transacao, empresaId, TipoFatura.PACOTE_EXTRA);

    if (aberta) {
        return aberta.url_pagamento;
    }

    const descricao = `Pacote extra de ${PACOTE_EXTRA.orcamentos} orçamentos`;
    const cobranca = await provedorPagamento.criarCobranca({
        cliente_id: assinatura.provedor_cliente_id!,
        referencia: empresaId,
        descricao,
        valor_centavos: PACOTE_EXTRA.preco_centavos,
        vencimento: extrairDiaBrasilia(new Date()),
    });

    await FaturaUtil.salvar(transacao, empresaId, cobranca, {
        tipo: TipoFatura.PACOTE_EXTRA,
        descricao,
        plano_versao_id: null,
        ciclo: null,
    });

    return cobranca.url_pagamento;
};
