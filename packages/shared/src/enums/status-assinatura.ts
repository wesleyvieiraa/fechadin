export const StatusAssinatura = {
    EM_TESTE: "em_teste",
    ATIVA: "ativa",
    EM_ATRASO: "em_atraso",
    BLOQUEADA: "bloqueada",
    CANCELADA: "cancelada",
} as const;

export type StatusAssinatura = (typeof StatusAssinatura)[keyof typeof StatusAssinatura];

export const NOMES_STATUS_ASSINATURA: Record<StatusAssinatura, string> = {
    em_teste: "Em teste",
    ativa: "Ativa",
    em_atraso: "Em atraso",
    bloqueada: "Bloqueada",
    cancelada: "Cancelada",
};
