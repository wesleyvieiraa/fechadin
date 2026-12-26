export const EtapaConversa = {
    LIVRE: "livre",
    AGUARDANDO_DADOS: "aguardando_dados",
    AGUARDANDO_CONFIRMACAO: "aguardando_confirmacao",
    /** A última resposta fez uma pergunta: "1" e "sim" respondem a ela, não confirmam. */
    AGUARDANDO_RESPOSTA: "aguardando_resposta",
    /** Há uma mudança no modelo do PDF para confirmar; "1" vale para ela, não para os orçamentos. */
    AGUARDANDO_MODELO: "aguardando_modelo",
} as const;

export type EtapaConversa = (typeof EtapaConversa)[keyof typeof EtapaConversa];
