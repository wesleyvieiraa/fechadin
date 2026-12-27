import { describe, expect, it } from "vitest";

import {
    aplicarMascaraCartao,
    aplicarMascaraValidadeCartao,
    validarNumeroCartao,
    validarValidadeCartao,
} from "./cartao";

describe("cartão", () => {
    it("confere o dígito verificador", () => {
        expect(validarNumeroCartao("4539 6560 4839 2220")).toBe(true);
        expect(validarNumeroCartao("3471 756966 23141")).toBe(true);
        expect(validarNumeroCartao("4539 6560 4839 2221")).toBe(false);
        expect(validarNumeroCartao("0000 0000 0000 0000")).toBe(false);
        expect(validarNumeroCartao("4539")).toBe(false);
    });

    it("separa os números em grupos", () => {
        expect(aplicarMascaraCartao("4539656048392220")).toBe("4539 6560 4839 2220");
        expect(aplicarMascaraCartao("347175696623141")).toBe("3471 756966 23141");
        expect(aplicarMascaraCartao("4539a")).toBe("4539");
    });

    it("aceita a validade até o fim do mês impresso", () => {
        const agora = new Date("2026-12-31T15:00:00Z");

        expect(aplicarMascaraValidadeCartao("122030")).toBe("12/30");
        expect(aplicarMascaraValidadeCartao("1230")).toBe("12/30");
        expect(validarValidadeCartao("12/26", agora)).toBe(true);
        expect(validarValidadeCartao("11/26", agora)).toBe(false);
        expect(validarValidadeCartao("13/30", agora)).toBe(false);
    });
});
