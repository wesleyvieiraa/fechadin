import { describe, expect, it } from "vitest";

import * as CatalogoUtils from "./CatalogoUtils";

describe("descreverDetalhe", () => {
    it.each([
        [{ unidade: "m²", descricao: "2 demãos" }, "por m², 2 demãos"],
        [{ unidade: "m²", descricao: "" }, "por m²"],
        [{ unidade: "", descricao: "2 demãos" }, "2 demãos"],
        [{ unidade: "", descricao: "" }, ""],
    ])("%j", (item, esperado) => {
        expect(CatalogoUtils.descreverDetalhe(item)).toBe(esperado);
    });
});

it("o item novo abre sem preço", () => {
    expect(CatalogoUtils.montarValores().preco_centavos).toBeUndefined();
});
