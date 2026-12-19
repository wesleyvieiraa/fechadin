import { describe, expect, it } from "vitest";

import { aplicarMascaraDocumento, validarDocumento } from "./documentos";

describe("documentos", () => {
    it("aceita CPF, CNPJ numérico e CNPJ alfanumérico válidos", () => {
        for (const documento of ["529.982.247-25", "11.222.333/0001-81", "12.ABC.345/01DE-35", "12abc34501de35"]) {
            expect(validarDocumento(documento), documento).toBe(true);
        }
    });

    it("recusa dígito errado, repetição e tamanho errado", () => {
        for (const documento of [
            "529.982.247-26",
            "111.111.111-11",
            "11.222.333/0001-82",
            "00.000.000/0000-00",
            "12.ABC.345/01DE-36",
            "123",
            "",
        ]) {
            expect(validarDocumento(documento), documento).toBe(false);
        }
    });

    it("aplica a máscara enquanto a pessoa digita", () => {
        expect(
            ["529", "5299", "52998224725", "112223330001", "11222333000181", "12abc34501de35"].map(
                aplicarMascaraDocumento,
            ),
        ).toEqual(["529", "529.9", "529.982.247-25", "11.222.333/0001", "11.222.333/0001-81", "12.ABC.345/01DE-35"]);
    });
});
