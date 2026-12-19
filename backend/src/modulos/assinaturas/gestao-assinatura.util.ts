import {
    CicloAssinatura,
    type DadosCortesia,
    type DadosCotaExtra,
    type DadosEscolhaPlano,
    type DadosPrecoPersonalizado,
    formatarCentavos,
    obterFimDoDiaBrasilia,
    StatusAssinatura,
    TipoFatura,
} from "@fechadin/shared";

import type { Transacao } from "../../db/conexao";
import { provedorPagamento } from "../../integracoes/pagamentos/pagamentos.fabrica";
import { ErroApi } from "../../utils/erros";
import type { AssinaturaEmpresa, VersaoPlano } from "./assinatura.util";
import * as AssinaturaUtil from "./assinatura.util";
import * as FaturaUtil from "./fatura.util";
import * as RenovacaoUtil from "./renovacao.util";
import * as TrocaPlanoUtil from "./troca-plano.util";

/** Campos antes e depois de uma ação do suporte, para a auditoria. */
export type MudancaAuditada = { antes: Record<string, unknown>; depois: Record<string, unknown> };

const travar = async (transacao: Transacao, empresaId: string) => {
    const assinatura = await AssinaturaUtil.travar(transacao, empresaId);

    if (!assinatura) {
        throw new ErroApi(404, "Cliente não encontrado.");
    }

    return assinatura;
};

const estaEmTeste = (assinatura: AssinaturaEmpresa): boolean => {
    return assinatura.status === StatusAssinatura.EM_TESTE && AssinaturaUtil.temAcessoVigente(assinatura);
};

/** No teste, ou com o plano pago, em dia e renovando. */
export const podeTrocarPlano = (assinatura: AssinaturaEmpresa): boolean => {
    const renovando = AssinaturaUtil.temPeriodoPago(assinatura) && assinatura.provedor_assinatura_id !== null;

    return !assinatura.cortesia && (estaEmTeste(assinatura) || renovando);
};

/** Com um plano pago e sem troca marcada para outro plano, que tiraria o preço. */
export const podeDefinirPreco = (
    { cortesia }: AssinaturaEmpresa,
    versao: VersaoPlano,
    proxima: Pick<VersaoPlano, "plano_id"> | null,
): boolean => {
    return !cortesia && versao.preco_centavos > 0 && (!proxima || proxima.plano_id === versao.plano_id);
};

const montarCobrado = async (transacao: Transacao, assinatura: AssinaturaEmpresa) => ({
    versao: await AssinaturaUtil.buscarVersaoDaEmpresa(
        transacao,
        assinatura,
        assinatura.proxima_plano_versao_id ?? assinatura.plano_versao_id,
    ),
    ciclo: assinatura.proximo_ciclo ?? assinatura.ciclo,
});

/** Muda o preço mensal no plano atual e nas faturas em aberto e futuras; `null` volta ao preço do plano. */
export const definirPreco = async (
    transacao: Transacao,
    empresaId: string,
    { preco_centavos }: DadosPrecoPersonalizado,
): Promise<MudancaAuditada> => {
    const assinatura = await travar(transacao, empresaId);
    const versao = await AssinaturaUtil.buscarVersao(transacao, assinatura.plano_versao_id);
    const proxima = assinatura.proxima_plano_versao_id
        ? await AssinaturaUtil.buscarVersao(transacao, assinatura.proxima_plano_versao_id)
        : null;

    if (!podeDefinirPreco(assinatura, versao, proxima)) {
        throw new ErroApi(422, "O preço personalizado é para quem tem um plano pago, sem cortesia nem troca marcada.");
    }

    if (preco_centavos !== null && preco_centavos < provedorPagamento.valor_minimo_centavos) {
        throw new ErroApi(422, `O menor preço é ${formatarCentavos(provedorPagamento.valor_minimo_centavos)}.`);
    }

    const atualizada = await AssinaturaUtil.atualizar(transacao, assinatura.id, {
        preco_personalizado_centavos: preco_centavos,
    });

    if (assinatura.provedor_assinatura_id) {
        await RenovacaoUtil.ajustar(transacao, atualizada, await montarCobrado(transacao, atualizada));
    }

    return {
        antes: { preco_personalizado_centavos: assinatura.preco_personalizado_centavos },
        depois: { preco_personalizado_centavos: preco_centavos },
    };
};

/** Libera um plano pago sem cobrança, encerrando a que existir. */
export const concederCortesia = async (
    transacao: Transacao,
    empresaId: string,
    { plano_id, ultimo_dia }: DadosCortesia,
): Promise<MudancaAuditada> => {
    const assinatura = await travar(transacao, empresaId);
    const versao = await AssinaturaUtil.buscarVersaoContratavel(transacao, assinatura, plano_id);
    const terminaEm = ultimo_dia ? obterFimDoDiaBrasilia(ultimo_dia) : null;

    if (terminaEm && terminaEm < new Date()) {
        throw new ErroApi(422, "Escolha hoje ou uma data futura.");
    }

    if (terminaEm && AssinaturaUtil.temPeriodoPago(assinatura) && terminaEm < assinatura.periodo_termina_em!) {
        throw new ErroApi(422, "O cliente já pagou um período que vai além dessa data. Escolha uma data depois dele.");
    }

    const atual = await AssinaturaUtil.buscarVersao(transacao, assinatura.plano_versao_id);

    await RenovacaoUtil.encerrar(transacao, assinatura);
    await FaturaUtil.cancelarAvulsas(
        transacao,
        await FaturaUtil.listarPendentes(transacao, empresaId, TipoFatura.TROCA_PLANO, TipoFatura.PACOTE_EXTRA),
    );
    await AssinaturaUtil.atualizar(transacao, assinatura.id, {
        ...AssinaturaUtil.SEM_MUDANCA,
        plano_versao_id: versao.id,
        status: StatusAssinatura.ATIVA,
        ciclo: CicloAssinatura.MENSAL,
        preco_personalizado_centavos: null,
        cortesia: true,
        cortesia_termina_em: terminaEm,
        cupom_id: null,
        cupom_faturas_restantes: null,
        teste_termina_em: null,
        periodo_termina_em: null,
        cancelada_em: null,
    });

    return {
        antes: {
            plano: atual.plano_nome,
            status: assinatura.status,
            cortesia: assinatura.cortesia,
            cortesia_termina_em: assinatura.cortesia_termina_em,
            periodo_termina_em: assinatura.periodo_termina_em,
        },
        depois: { plano: versao.plano_nome, cortesia: true, cortesia_termina_em: terminaEm },
    };
};

/** O cliente passa para o plano gratuito na hora. */
export const encerrarCortesia = async (transacao: Transacao, empresaId: string): Promise<MudancaAuditada> => {
    const assinatura = await travar(transacao, empresaId);

    if (!assinatura.cortesia) {
        throw new ErroApi(422, "Este cliente não tem cortesia.");
    }

    await AssinaturaUtil.mudarParaGratuito(transacao, assinatura);

    return {
        antes: { cortesia: true, cortesia_termina_em: assinatura.cortesia_termina_em },
        depois: { cortesia: false },
    };
};

/** No teste, o plano muda já; quem está pagando segue as mesmas regras da troca feita pelo cliente. */
export const trocarPlano = async (
    transacao: Transacao,
    empresaId: string,
    dados: DadosEscolhaPlano,
): Promise<MudancaAuditada> => {
    const assinatura = await travar(transacao, empresaId);

    if (!podeTrocarPlano(assinatura)) {
        throw new ErroApi(
            422,
            "A troca é para quem está no teste ou com o plano pago em dia. Para liberar, dê cortesia.",
        );
    }

    const atual = await AssinaturaUtil.buscarVersao(transacao, assinatura.plano_versao_id);
    const nova = await AssinaturaUtil.buscarVersaoContratavel(transacao, assinatura, dados.plano_id);

    if (!estaEmTeste(assinatura)) {
        await TrocaPlanoUtil.trocar(transacao, empresaId, dados);
    } else if (atual.plano_id === dados.plano_id && assinatura.ciclo === dados.ciclo) {
        throw new ErroApi(422, "Esse já é o plano do cliente.");
    } else {
        const atualizada = await AssinaturaUtil.atualizar(transacao, assinatura.id, {
            ...(await AssinaturaUtil.montarVersaoEmVigor(transacao, assinatura, nova.id)),
            ciclo: dados.ciclo,
        });

        if (assinatura.provedor_assinatura_id) {
            await RenovacaoUtil.iniciar(transacao, atualizada, {
                versao: nova,
                ciclo: dados.ciclo,
                primeiro_vencimento: RenovacaoUtil.obterProximoVencimento(assinatura.teste_termina_em!),
            });
        }
    }

    return {
        antes: { plano: atual.plano_nome, ciclo: assinatura.ciclo },
        depois: { plano: nova.plano_nome, ciclo: dados.ciclo },
    };
};

export const adicionarCota = async (
    transacao: Transacao,
    empresaId: string,
    { quantidade }: DadosCotaExtra,
): Promise<MudancaAuditada> => {
    const { id, cota_extra } = await travar(transacao, empresaId);

    await AssinaturaUtil.atualizar(transacao, id, { cota_extra: cota_extra + quantidade });

    return { antes: { cota_extra }, depois: { cota_extra: cota_extra + quantidade } };
};

/** Só o suporte desfaz: pagamento e cobrança seguem sem mexer no bloqueio. */
export const definirBloqueio = async (
    transacao: Transacao,
    empresaId: string,
    bloquear: boolean,
): Promise<MudancaAuditada> => {
    const { id, bloqueio_manual_em } = await travar(transacao, empresaId);

    if ((bloqueio_manual_em !== null) === bloquear) {
        throw new ErroApi(422, bloquear ? "Este cliente já está bloqueado." : "Este cliente não está bloqueado.");
    }

    const depois = { bloqueio_manual_em: bloquear ? new Date() : null };

    await AssinaturaUtil.atualizar(transacao, id, depois);

    return { antes: { bloqueio_manual_em }, depois };
};
