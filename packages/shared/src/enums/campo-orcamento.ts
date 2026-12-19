/** Partes do PDF que a empresa pode mostrar ou esconder. */
export const CampoOrcamento = {
    DOCUMENTO_CLIENTE: "documento_cliente",
    VALIDADE: "validade",
    PAGAMENTO: "pagamento",
    OBSERVACOES: "observacoes",
    ASSINATURA: "assinatura",
} as const;

export type CampoOrcamento = (typeof CampoOrcamento)[keyof typeof CampoOrcamento];

/** Usados enquanto a empresa não escolhe os dela. */
export const CAMPOS_VISIVEIS_PADRAO: CampoOrcamento[] = [
    CampoOrcamento.DOCUMENTO_CLIENTE,
    CampoOrcamento.VALIDADE,
    CampoOrcamento.PAGAMENTO,
    CampoOrcamento.OBSERVACOES,
];
