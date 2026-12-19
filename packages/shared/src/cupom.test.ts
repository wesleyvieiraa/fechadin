import { describe, expect, it } from "vitest";

import { calcularDesconto, descreverCupom, normalizarCodigoCupom } from "./cupom";
import { TipoDesconto } from "./enums/tipo-desconto";

describe("cupom", () => {
    it("normaliza o código", () => {
        expect(normalizarCodigoCupom("  bemvindo10 ")).toBe("BEMVINDO10");
    });

    it("calcula o desconto percentual arredondado", () => {
        expect(calcularDesconto(3990, { tipo_desconto: TipoDesconto.PERCENTUAL, valor_desconto: 15 })).toBe(599);
    });

    it("não deixa o valor fixo passar do valor cobrado", () => {
        expect(calcularDesconto(3990, { tipo_desconto: TipoDesconto.VALOR_FIXO, valor_desconto: 1000 })).toBe(1000);
        expect(calcularDesconto(500, { tipo_desconto: TipoDesconto.VALOR_FIXO, valor_desconto: 1000 })).toBe(500);
    });

    it("descreve o desconto e a duração", () => {
        const base = { tipo_desconto: TipoDesconto.PERCENTUAL, valor_desconto: 20 } as const;

        expect(descreverCupom({ ...base, quantidade_faturas: 1 })).toBe("20% de desconto na primeira fatura");
        expect(descreverCupom({ ...base, quantidade_faturas: 3 })).toBe("20% de desconto nas 3 primeiras faturas");
        expect(
            descreverCupom({ tipo_desconto: TipoDesconto.VALOR_FIXO, valor_desconto: 1000, quantidade_faturas: null }),
        ).toBe("R$ 10,00 de desconto em todas as faturas");
    });
});
