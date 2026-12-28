import { describe, expect, it } from "vitest";

import * as NomeItemUtil from "./nome-item.util";

describe("normalizarNome", () => {
    it.each([
        ["  Pintura de PAREDE (m²) ", "pintura de parede m2"],
        ["Instalação - ar-condicionado", "instalacao ar condicionado"],
        ["!!!", ""],
    ])("%s", (texto, esperado) => {
        expect(NomeItemUtil.normalizarNome(texto)).toBe(esperado);
    });
});

describe("compararUnidades", () => {
    it.each([
        ["m²", "M2", "serve"],
        ["metros", "m", "serve"],
        ["", "un", "serve"],
        ["unid.", "", "serve"],
        ["", "m²", "falta_medida"],
        ["un", "m²", "diferente"],
        ["dia", "m²", "diferente"],
    ])("item em %j e preço em %j: %s", (doItem, doPreco, esperado) => {
        expect(NomeItemUtil.compararUnidades(doItem, doPreco)).toBe(esperado);
    });
});
