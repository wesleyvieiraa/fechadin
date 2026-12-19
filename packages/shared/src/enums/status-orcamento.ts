export const StatusOrcamento = {
    RASCUNHO: "rascunho",
    AGUARDANDO_CONFIRMACAO: "aguardando_confirmacao",
    GERADO: "gerado",
    ENVIADO: "enviado",
    VISUALIZADO: "visualizado",
    APROVADO: "aprovado",
    ALTERACAO_SOLICITADA: "alteracao_solicitada",
    EXPIRADO: "expirado",
    PAGO_PARCIAL: "pago_parcial",
    PAGO: "pago",
} as const;

export type StatusOrcamento = (typeof StatusOrcamento)[keyof typeof StatusOrcamento];
