import { formatarCentavos } from "./dinheiro";
import { TipoDesconto } from "./enums/tipo-desconto";

export type DescontoCupom = {
    tipo_desconto: TipoDesconto;
    /** Percentual (1 a 100) ou centavos, conforme `tipo_desconto`. */
    valor_desconto: number;
};

/** Código como é gravado: sem espaços nas pontas e em maiúsculas. */
export const normalizarCodigoCupom = (codigo: string): string => codigo.trim().toUpperCase();

/** Quanto o cupom tira de um valor, sem passar do próprio valor. */
export const calcularDesconto = (valorCentavos: number, { tipo_desconto, valor_desconto }: DescontoCupom): number => {
    const desconto =
        tipo_desconto === TipoDesconto.PERCENTUAL ? Math.round((valorCentavos * valor_desconto) / 100) : valor_desconto;

    return Math.min(valorCentavos, Math.max(0, desconto));
};

/** "20%" ou "R$ 10,00". */
export const formatarDesconto = ({ tipo_desconto, valor_desconto }: DescontoCupom): string => {
    return tipo_desconto === TipoDesconto.PERCENTUAL ? `${valor_desconto}%` : formatarCentavos(valor_desconto);
};

/** "na primeira fatura", "nas 3 primeiras faturas" ou, sem limite, "em todas as faturas". */
export const descreverDuracaoDesconto = (quantidadeFaturas: number | null): string => {
    if (quantidadeFaturas === null) {
        return "em todas as faturas";
    }

    return quantidadeFaturas === 1 ? "na primeira fatura" : `nas ${quantidadeFaturas} primeiras faturas`;
};

/** "20% de desconto nas 3 primeiras faturas". */
export const descreverCupom = (cupom: DescontoCupom & { quantidade_faturas: number | null }): string => {
    return `${formatarDesconto(cupom)} de desconto ${descreverDuracaoDesconto(cupom.quantidade_faturas)}`;
};
