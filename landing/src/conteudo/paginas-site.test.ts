import { PAGINAS_SITE } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import { montarCaminhoRamo, RAMOS } from "./ramos";

describe("PAGINAS_SITE", () => {
    it("tem todas as páginas de ramo, e só elas, no formato de caminho do site", () => {
        const caminhos = PAGINAS_SITE.map(({ caminho }) => caminho);
        const caminhosRamo = caminhos.filter((caminho) => caminho.startsWith("/orcamento-"));

        expect(caminhosRamo.toSorted()).toEqual(RAMOS.map(montarCaminhoRamo).toSorted());
        expect(new Set(caminhos).size).toBe(caminhos.length);
    });
});
