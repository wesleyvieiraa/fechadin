/** Assunto de uma notificação do sino do admin. */
export const TipoNotificacaoAdmin = {
    IA_GASTO_EMPRESA: "ia_gasto_empresa",
    IA_GASTO_DIARIO: "ia_gasto_diario",
    FILA_FALHAS: "fila_falhas",
    FILA_PARADA: "fila_parada",
    ATENDIMENTO: "atendimento",
    BLOG: "blog",
} as const;

export type TipoNotificacaoAdmin = (typeof TipoNotificacaoAdmin)[keyof typeof TipoNotificacaoAdmin];
