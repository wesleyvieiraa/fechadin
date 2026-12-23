export const EtapaConversa = {
    LIVRE: "livre",
    AGUARDANDO_DADOS: "aguardando_dados",
    AGUARDANDO_CONFIRMACAO: "aguardando_confirmacao",
    /** A última resposta fez uma pergunta: "1" e "sim" respondem a ela, não confirmam. */
    AGUARDANDO_RESPOSTA: "aguardando_resposta",
} as const;

export type EtapaConversa = (typeof EtapaConversa)[keyof typeof EtapaConversa];
