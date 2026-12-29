import { describe, expect, it } from "vitest";

import * as RecebimentosUtils from "./RecebimentosUtils";

describe("descreverChave", () => {
    it.each([
        ["cpf", "12345678909", "CPF 123.456.789-09"],
        ["telefone", "42999990000", "Celular (42) 99999-0000"],
        ["email", "ana@exemplo.com", "E-mail ana@exemplo.com"],
    ] as const)("formata %s", (tipo, chave, esperado) => {
        expect(RecebimentosUtils.descreverChave({ tipo_chave: tipo, chave_pix: chave })).toBe(esperado);
    });
});

describe("ehCnpj", () => {
    it("olha só os dígitos", () => {
        expect(RecebimentosUtils.ehCnpj("11.222.333/0001-81")).toBe(true);
        expect(RecebimentosUtils.ehCnpj("123.456.789-09")).toBe(false);
    });
});
