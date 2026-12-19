import {
    extrairDiaBrasilia,
    obterFimDoDiaBrasilia,
    PACOTE_EXTRA,
    somarCiclos,
    somarDias,
    StatusAssinatura,
    StatusFatura,
    TipoFatura,
} from "@fechadin/shared";
import { validate as ehUuid } from "uuid";

import { db, type Transacao } from "../../db/conexao";
import type { CobrancaProvedor } from "../../integracoes/pagamentos/pagamentos";
import type { AssinaturaEmpresa } from "./assinatura.util";
import * as AssinaturaUtil from "./assinatura.util";
import * as AssinaturaEventoUtil from "./assinatura-evento.util";
import * as CupomAssinaturaUtil from "./cupom-assinatura.util";
import type { FaturaGravada } from "./fatura.util";
import * as FaturaUtil from "./fatura.util";
import * as RenovacaoUtil from "./renovacao.util";
import * as TrocaPlanoUtil from "./troca-plano.util";

/** Mudanças aceitas em cada status: aviso repetido ou fora de ordem não desfaz um pagamento. */
const PROXIMOS_STATUS: Record<StatusFatura, StatusFatura[]> = {
    pendente: [StatusFatura.PENDENTE, StatusFatura.PAGA, StatusFatura.CANCELADA, StatusFatura.ESTORNADA],
    cancelada: [StatusFatura.PAGA],
    paga: [StatusFatura.ESTORNADA],
    estornada: [],
};

/** Estende o acesso por um ciclo e, quando é a hora, põe em vigor o plano da fatura. */
const liberarPeriodo = async (
    transacao: Transacao,
    assinatura: AssinaturaEmpresa,
    { plano_versao_id, ciclo, vencimento }: FaturaGravada,
    diaPagamento: string,
) => {
    const agora = new Date();
    const periodoPago = AssinaturaUtil.temPeriodoPago(assinatura, agora);
    const semRecorrencia = assinatura.provedor_assinatura_id === null;
    const diaBase = semRecorrencia ? diaPagamento : vencimento;
    const fimAtual = periodoPago ? RenovacaoUtil.obterProximoVencimento(assinatura.periodo_termina_em!) : diaBase;
    const inicio = diaBase > fimAtual ? diaBase : fimAtual;
    const mudancaPendente = assinatura.mudanca_em !== null && assinatura.mudanca_em > agora;

    await AssinaturaUtil.atualizar(transacao, assinatura.id, {
        status: StatusAssinatura.ATIVA,
        periodo_termina_em: obterFimDoDiaBrasilia(somarDias(somarCiclos(inicio, ciclo!), -1)),
        ...(mudancaPendente || (periodoPago && !assinatura.proxima_plano_versao_id)
            ? {}
            : {
                  ...AssinaturaUtil.SEM_MUDANCA,
                  ...(await AssinaturaUtil.montarVersaoEmVigor(transacao, assinatura, plano_versao_id!)),
                  ciclo: ciclo!,
              }),
    });
};

const aplicarPagamento = async (
    transacao: Transacao,
    assinatura: AssinaturaEmpresa,
    fatura: FaturaGravada,
    diaPagamento: string,
) => {
    if (fatura.tipo === TipoFatura.ASSINATURA) {
        return liberarPeriodo(transacao, assinatura, fatura, diaPagamento);
    }

    if (fatura.tipo === TipoFatura.PACOTE_EXTRA) {
        await AssinaturaUtil.atualizar(transacao, assinatura.id, {
            cota_extra: assinatura.cota_extra + PACOTE_EXTRA.orcamentos,
        });

        return;
    }

    await TrocaPlanoUtil.aplicar(transacao, assinatura, {
        versao: await AssinaturaUtil.buscarVersaoDaEmpresa(transacao, assinatura, fatura.plano_versao_id!),
        ciclo: fatura.ciclo!,
    });
};

/** Desfaz o que o pagamento liberou; a troca de plano estornada não volta sozinha. */
const aplicarEstorno = async (
    transacao: Transacao,
    assinatura: AssinaturaEmpresa,
    { tipo }: FaturaGravada,
    sustentavaPeriodo: boolean,
) => {
    if (tipo === TipoFatura.PACOTE_EXTRA) {
        await AssinaturaUtil.atualizar(transacao, assinatura.id, {
            cota_extra: Math.max(0, assinatura.cota_extra - PACOTE_EXTRA.orcamentos),
        });
    }

    if (sustentavaPeriodo && AssinaturaUtil.temPeriodoPago(assinatura)) {
        await AssinaturaUtil.atualizar(transacao, assinatura.id, {
            periodo_termina_em: obterFimDoDiaBrasilia(somarDias(extrairDiaBrasilia(new Date()), -1)),
        });
    }
};

/** Fatura da cobrança; a que a recorrência gerou agora é criada, e a desconhecida vira `null`. */
const obterFatura = async (transacao: Transacao, assinatura: AssinaturaEmpresa, cobranca: CobrancaProvedor) => {
    const existente = await FaturaUtil.buscarPorCobranca(transacao, assinatura.empresa_id, cobranca.id);

    if (existente) {
        return existente;
    }

    if (!cobranca.assinatura_id || cobranca.assinatura_id !== assinatura.provedor_assinatura_id) {
        return null;
    }

    const planoVersaoId = assinatura.proxima_plano_versao_id ?? assinatura.plano_versao_id;
    const ciclo = assinatura.proximo_ciclo ?? assinatura.ciclo;
    const versao = await AssinaturaUtil.buscarVersaoDaEmpresa(transacao, assinatura, planoVersaoId);
    const { descricao, valor_centavos: valorCheio } = AssinaturaUtil.montarCobranca(versao, ciclo);

    return FaturaUtil.salvar(
        transacao,
        assinatura.empresa_id,
        { ...cobranca, status: StatusFatura.PENDENTE },
        {
            tipo: TipoFatura.ASSINATURA,
            descricao,
            plano_versao_id: planoVersaoId,
            ciclo,
            desconto_centavos: Math.max(0, valorCheio - cobranca.valor_centavos),
        },
    );
};

/** Conta a fatura paga com desconto; na última, as próximas faturas voltam ao preço cheio. */
const encerrarDescontoSeAcabou = async (transacao: Transacao, empresaId: string) => {
    const assinatura = (await AssinaturaUtil.travar(transacao, empresaId))!;
    const acabou = await CupomAssinaturaUtil.consumirFatura(transacao, assinatura);

    if (!acabou || !assinatura.provedor_assinatura_id) {
        return;
    }

    const semCupom = { ...assinatura, ...CupomAssinaturaUtil.SEM_CUPOM };

    await RenovacaoUtil.ajustar(transacao, semCupom, {
        versao: await AssinaturaUtil.buscarVersaoDaEmpresa(
            transacao,
            semCupom,
            semCupom.proxima_plano_versao_id ?? semCupom.plano_versao_id,
        ),
        ciclo: semCupom.proximo_ciclo ?? semCupom.ciclo,
    });
};

/** Grava o que o provedor informou e aplica o efeito uma vez só; devolve a empresa quando algo mudou. */
export const registrar = (cobranca: CobrancaProvedor): Promise<string | null> => {
    return db.transaction(async (transacao) => {
        const empresaId = cobranca.referencia;
        const assinatura =
            empresaId && ehUuid(empresaId) ? await AssinaturaUtil.travar(transacao, empresaId) : undefined;
        const fatura = assinatura && (await obterFatura(transacao, assinatura, cobranca));

        if (!assinatura || !fatura || !PROXIMOS_STATUS[fatura.status].includes(cobranca.status)) {
            return null;
        }

        const ultimaPaga = await FaturaUtil.buscarUltimaPaga(transacao, assinatura.empresa_id);

        await FaturaUtil.sincronizar(transacao, fatura.id, cobranca);

        if (cobranca.status === StatusFatura.PAGA) {
            if (fatura.tipo === TipoFatura.ASSINATURA) {
                await AssinaturaEventoUtil.registrarFimTeste(transacao, assinatura);
            }

            const diaPagamento = cobranca.pago_em ?? extrairDiaBrasilia(new Date());

            await aplicarPagamento(transacao, assinatura, fatura, diaPagamento);

            if (fatura.tipo === TipoFatura.ASSINATURA && fatura.desconto_centavos > 0) {
                await encerrarDescontoSeAcabou(transacao, assinatura.empresa_id);
            }
        }

        if (cobranca.status === StatusFatura.ESTORNADA && fatura.status === StatusFatura.PAGA) {
            await aplicarEstorno(transacao, assinatura, fatura, ultimaPaga?.id === fatura.id);
        }

        return assinatura.empresa_id;
    });
};
