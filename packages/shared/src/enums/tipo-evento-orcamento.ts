export const TipoEventoOrcamento = {
    ENVIADO: "enviado",
    VISUALIZADO: "visualizado",
    APROVADO: "aprovado",
    ALTERACAO_SOLICITADA: "alteracao_solicitada",
    PAGAMENTO_RECEBIDO: "pagamento_recebido",
    PAGAMENTO_ESTORNADO: "pagamento_estornado",
} as const;

export type TipoEventoOrcamento = (typeof TipoEventoOrcamento)[keyof typeof TipoEventoOrcamento];
