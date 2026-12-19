import { describe, expect, it } from "vitest";

import { formatarCentavos } from "./dinheiro";

describe("formatarCentavos", () => {
    it("formata centavos como moeda brasileira", () => {
        const valorFormatado = formatarCentavos(123456);

        expect(valorFormatado.replace(/\s/g, " ")).toBe("R$ 1.234,56");
    });
});
