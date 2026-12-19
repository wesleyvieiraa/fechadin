import { describe, expect, it } from "vitest";

import { descreverCota } from "./cota";

describe("descreverCota", () => {
    it.each([
        [3, null, "3 orçamentos por dia"],
        [1, null, "1 orçamento por dia"],
        [null, 1200, "1.200 orçamentos por mês"],
        [3, 60, "3 orçamentos por dia, até 60 por mês"],
    ])("descreve %s por dia e %s por mês", (porDia, porMes, texto) => {
        expect(descreverCota({ orcamentos_por_dia: porDia, orcamentos_por_mes: porMes })).toBe(texto);
    });
});
