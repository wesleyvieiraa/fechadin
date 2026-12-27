import { type CicloAssinatura, extrairDiaBrasilia, somarDias, StatusFatura, TipoFatura } from "@fechadin/shared";

import type { Db, Transacao } from "../../db/conexao";
import type { CobrancaProvedor } from "../../integracoes/pagamentos/pagamentos";
import { ErroCartao } from "../../integracoes/pagamentos/pagamentos";
import { provedorPagamento } from "../../integracoes/pagamentos/pagamentos.fabrica";
import { decifrar } from "../../utils/seguranca";
import type { AssinaturaEmpresa, VersaoPlano } from "./assinatura.util";
import * as AssinaturaUtil from "./assinatura.util";
import * as CupomAssinaturaUtil from "./cupom-assinatura.util";
import * as FaturaUtil from "./fatura.util";

type PlanoCobrado = { versao: VersaoPlano; ciclo: CicloAssinatura };

/** Valor e descrição de um ciclo do plano, com o desconto do cupom da assinatura. */
export const montarCobranca = async (transacao: Db | Transacao, assinatura: AssinaturaEmpresa, plano: PlanoCobrado) => {
    const cheia = AssinaturaUtil.montarCobranca(plano.versao, plano.ciclo);
    const desconto = await CupomAssinaturaUtil.obterDesconto(transacao, assinatura, plano);

    if (!desconto) {
        return cheia;
    }

    return { ...cheia, valor_centavos: CupomAssinaturaUtil.aplicarDesconto(cheia.valor_centavos, desconto) };
};

const gravarCobrancas = async (
    transacao: Transacao,
    empresaId: string,
    cobrancas: CobrancaProvedor[],
    { versao, ciclo }: PlanoCobrado,
) => {
    const { descricao, valor_centavos: valorCheio } = AssinaturaUtil.montarCobranca(versao, ciclo);

    for (const cobranca of cobrancas) {
        await FaturaUtil.salvar(transacao, empresaId, cobranca, {
            tipo: TipoFatura.ASSINATURA,
            descricao,
            plano_versao_id: versao.id,
            ciclo,
            desconto_centavos: Math.max(0, valorCheio - cobranca.valor_centavos),
        });
    }
};

/** Primeiro dia sem acesso pago ou de teste: quando vence a próxima fatura. */
export const obterProximoVencimento = (fimAcesso: Date): string => somarDias(extrairDiaBrasilia(fimAcesso), 1);

/** Encerra a cobrança recorrente e as faturas dela que estão em aberto. */
export const encerrar = async (transacao: Transacao, assinatura: AssinaturaEmpresa) => {
    if (!assinatura.provedor_assinatura_id) {
        return assinatura;
    }

    await provedorPagamento.cancelarAssinatura(assinatura.provedor_assinatura_id);
    await FaturaUtil.marcarCanceladas(transacao, assinatura.empresa_id);

    return AssinaturaUtil.atualizar(transacao, assinatura.id, { provedor_assinatura_id: null });
};

/**
 * Começa a cobrança recorrente, no lugar da anterior, e grava a primeira fatura. Segue no cartão salvo; se ele não
 * for mais aceito, é esquecido e a fatura fica para ser paga à mão.
 */
export const iniciar = async (
    transacao: Transacao,
    original: AssinaturaEmpresa,
    { primeiro_vencimento, ...plano }: PlanoCobrado & { primeiro_vencimento: string },
) => {
    const assinatura = await encerrar(transacao, original);
    const dados = {
        ...(await montarCobranca(transacao, assinatura, plano)),
        cliente_id: assinatura.provedor_cliente_id!,
        referencia: assinatura.empresa_id,
        ciclo: plano.ciclo,
        primeiro_vencimento,
        cartao_token: assinatura.provedor_cartao_token && decifrar(assinatura.provedor_cartao_token),
    };
    let semCartao = false;
    const { id, cobrancas } = await provedorPagamento.criarAssinatura(dados).catch((erro: unknown) => {
        if (!(erro instanceof ErroCartao)) {
            throw erro;
        }

        semCartao = true;

        return provedorPagamento.criarAssinatura({ ...dados, cartao_token: null });
    });

    await gravarCobrancas(transacao, assinatura.empresa_id, cobrancas, plano);

    return AssinaturaUtil.atualizar(transacao, assinatura.id, {
        ...(semCartao ? AssinaturaUtil.SEM_CARTAO : {}),
        provedor: provedorPagamento.nome,
        provedor_assinatura_id: id,
    });
};

/**
 * Faz a próxima fatura sair com o plano pedido. No mesmo ciclo muda só o preço; com outro ciclo, ou com
 * `recomecar`, a recorrência é refeita para vencer depois do período pago.
 */
export const ajustar = async (
    transacao: Transacao,
    assinatura: AssinaturaEmpresa,
    { recomecar = false, ...plano }: PlanoCobrado & { recomecar?: boolean },
) => {
    const cicloCobrado = assinatura.proximo_ciclo ?? assinatura.ciclo;

    if (recomecar || cicloCobrado !== plano.ciclo) {
        return iniciar(transacao, assinatura, {
            ...plano,
            primeiro_vencimento: obterProximoVencimento(assinatura.periodo_termina_em!),
        });
    }

    const cobrancas = await provedorPagamento.atualizarAssinatura(
        assinatura.provedor_assinatura_id!,
        await montarCobranca(transacao, assinatura, plano),
    );

    await gravarCobrancas(
        transacao,
        assinatura.empresa_id,
        cobrancas.filter(({ status }) => status === StatusFatura.PENDENTE),
        plano,
    );

    return assinatura;
};
