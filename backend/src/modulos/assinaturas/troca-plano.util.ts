import {
    calcularPrecoCiclo,
    CicloAssinatura,
    contarDias,
    type DadosEscolhaPlano,
    extrairDiaBrasilia,
    obterFimDoDiaBrasilia,
    type SimulacaoTroca,
    somarCiclos,
    somarDias,
    TipoFatura,
} from "@fechadin/shared";

import { db, type Transacao } from "../../db/conexao";
import { provedorPagamento } from "../../integracoes/pagamentos/pagamentos.fabrica";
import { ErroApi } from "../../utils/erros";
import type { AssinaturaEmpresa, VersaoPlano } from "./assinatura.util";
import * as AssinaturaUtil from "./assinatura.util";
import * as FaturaUtil from "./fatura.util";
import * as RenovacaoUtil from "./renovacao.util";

type PlanoCiclo = { versao: VersaoPlano; ciclo: CicloAssinatura };
type Periodo = Pick<AssinaturaEmpresa, "periodo_termina_em" | "ciclo">;

/** Dia em que a troca começa a contar: hoje ou, com o último ciclo pago ainda por começar, o início dele. */
const obterInicioTroca = ({ periodo_termina_em, ciclo }: Periodo, agora: Date): string => {
    const hoje = extrairDiaBrasilia(agora);
    const inicioCiclo = somarCiclos(RenovacaoUtil.obterProximoVencimento(periodo_termina_em!), ciclo, -1);

    return inicioCiclo > hoje ? inicioCiclo : hoje;
};

/**
 * Quanto custa a troca agora. Plano mais caro no mesmo ciclo paga a diferença pelos dias que faltam; ir do
 * mensal para o anual paga o ano descontando o que sobra do mês; o resto espera o fim do período, sem custo.
 */
export const calcular = (periodo: Periodo, atual: PlanoCiclo, nova: PlanoCiclo, agora = new Date()): SimulacaoTroca => {
    const { periodo_termina_em } = periodo;
    const inicio = obterInicioTroca(periodo, agora);
    const fimPeriodo = RenovacaoUtil.obterProximoVencimento(periodo_termina_em!);
    const precoAtual = calcularPrecoCiclo(atual.versao.preco_centavos, atual.ciclo);
    const precoNovo = calcularPrecoCiclo(nova.versao.preco_centavos, nova.ciclo);
    const diasRestantes = contarDias(inicio, fimPeriodo);
    const diasCiclo = contarDias(somarCiclos(fimPeriodo, atual.ciclo, -1), fimPeriodo);
    const calcularProporcional = (valorCentavos: number) => Math.round((valorCentavos * diasRestantes) / diasCiclo);

    if (atual.ciclo !== nova.ciclo && nova.ciclo === CicloAssinatura.ANUAL) {
        return {
            imediata: true,
            valor_centavos: Math.max(0, precoNovo - calcularProporcional(precoAtual)),
            vale_em: null,
            proximo_vencimento: somarCiclos(inicio, nova.ciclo),
            proximo_valor_centavos: precoNovo,
        };
    }

    const imediata = atual.ciclo === nova.ciclo && precoNovo > precoAtual;

    return {
        imediata,
        valor_centavos: imediata ? calcularProporcional(precoNovo - precoAtual) : 0,
        vale_em: imediata ? null : periodo_termina_em!.toISOString(),
        proximo_vencimento: fimPeriodo,
        proximo_valor_centavos: precoNovo,
    };
};

/** Passa para o plano novo já e faz a recorrência acompanhar. */
export const aplicar = async (transacao: Transacao, assinatura: AssinaturaEmpresa, { versao, ciclo }: PlanoCiclo) => {
    const mudouCiclo = assinatura.ciclo !== ciclo;
    const ultimoDia = somarDias(somarCiclos(obterInicioTroca(assinatura, new Date()), ciclo), -1);
    const comPeriodo = mudouCiclo
        ? { ...assinatura, periodo_termina_em: obterFimDoDiaBrasilia(ultimoDia) }
        : assinatura;

    if (assinatura.provedor_assinatura_id) {
        await RenovacaoUtil.ajustar(transacao, comPeriodo, { versao, ciclo, recomecar: mudouCiclo });
    }

    return AssinaturaUtil.atualizar(transacao, assinatura.id, {
        ...AssinaturaUtil.SEM_MUDANCA,
        ...(await AssinaturaUtil.montarVersaoEmVigor(transacao, assinatura, versao.id)),
        ciclo,
        periodo_termina_em: comPeriodo.periodo_termina_em,
    });
};

const buscarTrocavel = async (transacao: Transacao, empresaId: string) => {
    const assinatura = await AssinaturaUtil.travar(transacao, empresaId);

    if (!assinatura || !AssinaturaUtil.temPeriodoPago(assinatura)) {
        throw new ErroApi(422, "A troca de plano é para quem está com a assinatura em dia.");
    }

    if (!assinatura.provedor_assinatura_id) {
        throw new ErroApi(422, "Sua assinatura foi cancelada. Reative antes de trocar de plano.");
    }

    const atual = {
        versao: await AssinaturaUtil.buscarVersaoDaEmpresa(transacao, assinatura),
        ciclo: assinatura.ciclo,
    };

    return { assinatura, atual };
};

const ehMesmoPlano = (atual: PlanoCiclo, { plano_id, ciclo }: DadosEscolhaPlano): boolean => {
    return atual.versao.plano_id === plano_id && atual.ciclo === ciclo;
};

/** Mostra o custo e a data da troca sem mudar nada. */
export const simular = (empresaId: string, dados: DadosEscolhaPlano): Promise<SimulacaoTroca> => {
    return db.transaction(async (transacao) => {
        const { assinatura, atual } = await buscarTrocavel(transacao, empresaId);

        if (ehMesmoPlano(atual, dados)) {
            throw new ErroApi(422, "Esse já é o seu plano.");
        }

        const versao = await AssinaturaUtil.buscarVersaoContratavel(transacao, assinatura, dados.plano_id);
        const nova = { versao, ciclo: dados.ciclo };
        const simulacao = calcular(assinatura, atual, nova);
        const cobravel = simulacao.valor_centavos >= provedorPagamento.valor_minimo_centavos;
        const proxima = await RenovacaoUtil.montarCobranca(transacao, assinatura, nova);

        return {
            ...simulacao,
            valor_centavos: cobravel ? simulacao.valor_centavos : 0,
            proximo_valor_centavos: proxima.valor_centavos,
        };
    });
};

/**
 * Troca o plano e devolve o endereço de pagamento da diferença; `null` quando não há nada a pagar. Diferença
 * menor que o mínimo do provedor não é cobrada. Escolher o plano atual desfaz a troca marcada.
 */
export const trocar = async (
    transacao: Transacao,
    empresaId: string,
    dados: DadosEscolhaPlano,
): Promise<string | null> => {
    const { assinatura, atual } = await buscarTrocavel(transacao, empresaId);
    const mesmoPlano = ehMesmoPlano(atual, dados);

    if (mesmoPlano && !assinatura.proxima_plano_versao_id) {
        throw new ErroApi(422, "Esse já é o seu plano.");
    }

    await FaturaUtil.cancelarAvulsas(
        transacao,
        await FaturaUtil.listarPendentes(transacao, empresaId, TipoFatura.TROCA_PLANO),
    );

    if (mesmoPlano) {
        await RenovacaoUtil.ajustar(transacao, assinatura, atual);
        await AssinaturaUtil.atualizar(transacao, assinatura.id, AssinaturaUtil.SEM_MUDANCA);

        return null;
    }

    const nova = {
        versao: await AssinaturaUtil.buscarVersaoContratavel(transacao, assinatura, dados.plano_id),
        ciclo: dados.ciclo,
    };
    const { imediata, valor_centavos } = calcular(assinatura, atual, nova);

    if (!imediata) {
        await RenovacaoUtil.ajustar(transacao, assinatura, nova);
        await AssinaturaUtil.atualizar(transacao, assinatura.id, {
            proxima_plano_versao_id: nova.versao.id,
            proximo_ciclo: nova.ciclo,
            mudanca_em: assinatura.periodo_termina_em,
        });

        return null;
    }

    if (valor_centavos < provedorPagamento.valor_minimo_centavos) {
        await aplicar(transacao, assinatura, nova);

        return null;
    }

    const descricao = `Troca para o plano ${nova.versao.plano_nome} ${nova.ciclo}`;
    const cobranca = await provedorPagamento.criarCobranca({
        cliente_id: assinatura.provedor_cliente_id!,
        referencia: empresaId,
        descricao,
        valor_centavos,
        vencimento: extrairDiaBrasilia(new Date()),
    });

    await FaturaUtil.salvar(transacao, empresaId, cobranca, {
        tipo: TipoFatura.TROCA_PLANO,
        descricao,
        plano_versao_id: nova.versao.id,
        ciclo: nova.ciclo,
    });

    return cobranca.url_pagamento;
};
