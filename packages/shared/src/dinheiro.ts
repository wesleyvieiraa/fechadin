const FORMATADOR_BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Formata um valor em centavos (inteiro) como moeda brasileira: 123456 → "R$ 1.234,56". */
export const formatarCentavos = (valorCentavos: number): string => {
    return FORMATADOR_BRL.format(valorCentavos / 100);
};
