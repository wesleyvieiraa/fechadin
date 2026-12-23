import { describe, expect, it } from "vitest";

import { calcularTotais, calcularValidade } from "./orcamento-conteudo.util";

const criarItem = (quantidade: number, valorCentavos: number) => ({
    descricao: "Item",
    quantidade,
    unidade: "m²",
    valor_unitario_centavos: valorCentavos,
});

describe("totais do orçamento", () => {
    it("o total é a soma dos itens menos o desconto", () => {
        const itens = [criarItem(3.5, 12_990), criarItem(2, 4999)];
        const totais = calcularTotais({ itens, desconto_centavos: 463 });

        expect(totais.itens.map((item) => item.total_centavos)).toEqual([45_465, 9998]);
        expect(totais).toMatchObject({ subtotal_centavos: 55_463, total_centavos: 55_000 });
    });

    it("soma os itens já com o desconto de cada um", () => {
        const itens = [{ ...criarItem(1, 85_000), desconto_centavos: 10_000 }, criarItem(1, 18_000)];
        const totais = calcularTotais({ itens, desconto_centavos: 3000 });

        expect(totais.itens.map((item) => [item.desconto_centavos, item.total_centavos])).toEqual([
            [10_000, 75_000],
            [0, 18_000],
        ]);
        expect(totais).toMatchObject({ subtotal_centavos: 93_000, total_centavos: 90_000 });
    });

    it("recusa desconto maior que a soma", () => {
        expect(() => calcularTotais({ itens: [criarItem(1, 100)], desconto_centavos: 101 })).toThrow("desconto");
    });
});

it("a validade vai até o fim do dia em Brasília, inclusive perto da meia-noite UTC", () => {
    expect(calcularValidade(new Date("2026-12-16T01:00:00Z"), 15).toISOString()).toBe("2026-12-31T02:59:59.999Z");
});
