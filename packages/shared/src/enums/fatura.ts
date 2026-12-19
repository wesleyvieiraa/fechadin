export const TipoFatura = {
    ASSINATURA: "assinatura",
    TROCA_PLANO: "troca_plano",
    PACOTE_EXTRA: "pacote_extra",
} as const;

export type TipoFatura = (typeof TipoFatura)[keyof typeof TipoFatura];

export const StatusFatura = {
    PENDENTE: "pendente",
    PAGA: "paga",
    CANCELADA: "cancelada",
    ESTORNADA: "estornada",
} as const;

export type StatusFatura = (typeof StatusFatura)[keyof typeof StatusFatura];
