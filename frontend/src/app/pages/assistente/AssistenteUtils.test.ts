import { describe, expect, it } from "vitest";

import {
    ajustarParcelas,
    alternarPagamento,
    possuiPagamento,
    SUGESTOES_PAGAMENTO,
    temSoSugestoes,
} from "./AssistenteUtils";

describe("alternarPagamento", () => {
    it("soma as sugestões na ordem em que foram marcadas", () => {
        const texto = ["À vista no Pix", "Na entrega do serviço", "12x sem juros"].reduce(alternarPagamento, "");

        expect(texto).toBe("À vista no Pix ou na entrega do serviço ou 12x sem juros");
    });

    it("tira a sugestão já marcada e mantém a inicial maiúscula", () => {
        expect(alternarPagamento("À vista no Pix ou na entrega do serviço", "À vista no Pix")).toBe(
            "Na entrega do serviço",
        );
        expect(alternarPagamento("À vista no Pix", "À vista no Pix")).toBe("");
    });

    it("mantém o que foi escrito à mão", () => {
        const texto = alternarPagamento("Boleto, 30 dias", "12x sem juros");

        expect(texto).toBe("Boleto, 30 dias ou 12x sem juros");
        expect(alternarPagamento(texto, "12x sem juros")).toBe("Boleto, 30 dias");
    });

    it("cabe no limite do campo com todas as sugestões marcadas", () => {
        expect(SUGESTOES_PAGAMENTO.reduce(alternarPagamento, "").length).toBeLessThanOrEqual(200);
    });
});

describe("ajustarParcelas", () => {
    const VAZIAS = { parcelas: null, acrescimo: null };
    const SEM_JUROS = { parcelas: 12, acrescimo: 0 };

    it("preenche e limpa junto com a sugestão sem juros", () => {
        expect(ajustarParcelas(VAZIAS, "12x sem juros", "12x sem juros")).toEqual(SEM_JUROS);
        expect(ajustarParcelas(SEM_JUROS, "12x sem juros", "")).toEqual(VAZIAS);
    });

    it("não mexe no que a pessoa digitou nem com as outras sugestões", () => {
        const digitadas = { parcelas: 6, acrescimo: 5 };

        expect(ajustarParcelas(digitadas, "12x sem juros", "12x sem juros")).toEqual(digitadas);
        expect(ajustarParcelas(digitadas, "12x sem juros", "")).toEqual(digitadas);
        expect(ajustarParcelas(VAZIAS, "12x com taxa", "12x com taxa")).toEqual(VAZIAS);
    });
});

describe("possuiPagamento", () => {
    it("reconhece só a sugestão inteira, sem diferenciar maiúsculas", () => {
        expect(possuiPagamento("À vista no Pix ou na entrega do serviço", "Na entrega do serviço")).toBe(true);
        expect(possuiPagamento("12x sem juros no cartão", "12x sem juros")).toBe(false);
        expect(possuiPagamento("", "À vista no Pix")).toBe(false);
    });
});

describe("temSoSugestoes", () => {
    it("distingue texto pronto de texto escrito à mão", () => {
        expect(temSoSugestoes("À vista no Pix ou 12x sem juros")).toBe(true);
        expect(temSoSugestoes("Boleto ou 12x sem juros")).toBe(false);
    });
});
