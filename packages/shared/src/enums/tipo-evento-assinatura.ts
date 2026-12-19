/** Fatos da história de uma assinatura que os campos dela não guardam depois da mudança seguinte. */
export const TipoEventoAssinatura = {
    TESTE_TERMINOU: "teste_terminou",
    CANCELADA: "cancelada",
    REATIVADA: "reativada",
} as const;

export type TipoEventoAssinatura = (typeof TipoEventoAssinatura)[keyof typeof TipoEventoAssinatura];
