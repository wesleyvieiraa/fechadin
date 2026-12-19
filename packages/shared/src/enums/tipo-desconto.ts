export const TipoDesconto = {
    PERCENTUAL: "percentual",
    VALOR_FIXO: "valor_fixo",
} as const;

export type TipoDesconto = (typeof TipoDesconto)[keyof typeof TipoDesconto];

export const NOMES_TIPO_DESCONTO: Record<TipoDesconto, string> = {
    percentual: "Percentual",
    valor_fixo: "Valor fixo",
};
