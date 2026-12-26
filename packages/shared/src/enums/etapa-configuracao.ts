/** O que a conversa do WhatsApp está pedindo na configuração inicial, na ordem em que pergunta. */
export const EtapaConfiguracao = {
    LOGO: "logo",
    COR: "cor",
    DOCUMENTO: "documento",
    TELEFONE: "telefone",
    EMAIL: "email",
    ENDERECO: "endereco",
    PAGAMENTO: "pagamento",
    VALIDADE: "validade",
    OBSERVACOES: "observacoes",
} as const;

export type EtapaConfiguracao = (typeof EtapaConfiguracao)[keyof typeof EtapaConfiguracao];
