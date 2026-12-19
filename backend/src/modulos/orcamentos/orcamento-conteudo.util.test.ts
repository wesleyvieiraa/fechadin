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

    it("recusa desconto maior que a soma", () => {
        expect(() => calcularTotais({ itens: [criarItem(1, 100)], desconto_centavos: 101 })).toThrow("desconto");
    });
});

it("a validade vai até o fim do dia em Brasília, inclusive perto da meia-noite UTC", () => {
    expect(calcularValidade(new Date("2026-12-16T01:00:00Z"), 15).toISOString()).toBe("2026-12-31T02:59:59.999Z");
});
