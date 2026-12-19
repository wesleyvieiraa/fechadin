import {
    type AssinaturaAdmin,
    contarDias,
    extrairDiaBrasilia,
    type FaturaAdmin,
    formatarDia,
    SITUACOES_ASSINATURA_ADMIN,
    SITUACOES_FATURA_ADMIN,
    type SituacaoAssinaturaAdmin,
    type SituacaoFaturaAdmin,
    StatusAssinatura,
    StatusFatura,
} from "@fechadin/shared";

import type { OpcaoSituacao } from "../../../components/FiltroSituacao";

const ROTULOS_ASSINATURA: Record<SituacaoAssinaturaAdmin, string> = {
    todas: "Todas",
    em_teste: "Em teste",
    ativa: "Ativas",
    em_atraso: "Em atraso",
    bloqueada: "Bloqueadas",
    cancelada: "Canceladas",
    cortesia: "Cortesia",
};

const ROTULOS_FATURA: Record<SituacaoFaturaAdmin, string> = {
    todas: "Todas",
    em_aberto: "Em aberto",
    vencida: "Vencidas",
    paga: "Pagas",
    cancelada: "Canceladas",
    estornada: "Estornadas",
};

export const OPCOES_ASSINATURA: OpcaoSituacao<SituacaoAssinaturaAdmin>[] = SITUACOES_ASSINATURA_ADMIN.map((valor) => ({
    valor,
    rotulo: ROTULOS_ASSINATURA[valor],
}));

export const OPCOES_FATURA: OpcaoSituacao<SituacaoFaturaAdmin>[] = SITUACOES_FATURA_ADMIN.map((valor) => ({
    valor,
    rotulo: ROTULOS_FATURA[valor],
}));

/** Lê a situação da URL; valor desconhecido volta para "todas". */
export const lerSituacao = <Situacao extends string>(valor: string | null, opcoes: readonly Situacao[]): Situacao => {
    return opcoes.find((opcao) => opcao === valor) ?? opcoes[0]!;
};

/** O que o prazo significa na situação da assinatura. */
export const descreverPrazo = ({ fim_acesso, status, cortesia, cancelada_em }: AssinaturaAdmin): string => {
    if (!fim_acesso) {
        return cortesia ? "Cortesia sem prazo" : "-";
    }

    const dia = formatarDia(fim_acesso);

    if (cortesia) {
        return `Cortesia até ${dia}`;
    }

    if (cancelada_em) {
        return `Cancelada, acesso até ${dia}`;
    }

    if (status === StatusAssinatura.EM_TESTE) {
        return `Teste até ${dia}`;
    }

    return status === StatusAssinatura.ATIVA ? `Pago até ${dia}` : `Venceu em ${dia}`;
};

/** Dias desde o vencimento da fatura em aberto; 0 quando ainda não venceu ou não está em aberto. */
export const contarDiasAtraso = ({ status, vencimento }: FaturaAdmin, agora = new Date()): number => {
    return status === StatusFatura.PENDENTE ? Math.max(0, contarDias(vencimento, extrairDiaBrasilia(agora))) : 0;
};
