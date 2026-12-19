export const TipoEventoOrcamento = {
    ENVIADO: "enviado",
    VISUALIZADO: "visualizado",
    APROVADO: "aprovado",
    ALTERACAO_SOLICITADA: "alteracao_solicitada",
} as const;

export type TipoEventoOrcamento = (typeof TipoEventoOrcamento)[keyof typeof TipoEventoOrcamento];
