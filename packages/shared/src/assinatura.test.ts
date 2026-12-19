import { describe, expect, it } from "vitest";

import { calcularPrecoCiclo, contarDias, somarCiclos, somarDias } from "./assinatura";

describe("assinatura", () => {
    it("cobra dez mensalidades no ciclo anual", () => {
        expect(calcularPrecoCiclo(3990, "mensal")).toBe(3990);
        expect(calcularPrecoCiclo(3990, "anual")).toBe(39_900);
    });

    it("soma ciclos sem passar do fim do mês", () => {
        expect(somarCiclos("2027-01-31", "mensal")).toBe("2027-02-28");
        expect(somarCiclos("2026-12-16", "mensal")).toBe("2027-01-16");
        expect(somarCiclos("2028-02-29", "anual")).toBe("2029-02-28");
        expect(somarCiclos("2027-01-16", "mensal", -1)).toBe("2026-12-16");
    });

    it("conta e soma dias na virada do ano", () => {
        expect(contarDias("2026-12-16", "2027-01-16")).toBe(31);
        expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
    });
});
