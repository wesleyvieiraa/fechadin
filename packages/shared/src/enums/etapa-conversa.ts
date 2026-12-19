export const EtapaConversa = {
    LIVRE: "livre",
    AGUARDANDO_DADOS: "aguardando_dados",
    AGUARDANDO_CONFIRMACAO: "aguardando_confirmacao",
} as const;

export type EtapaConversa = (typeof EtapaConversa)[keyof typeof EtapaConversa];
