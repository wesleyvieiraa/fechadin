import { describe, expect, it } from "vitest";

import { esquemaFuncionalidadesEmpresa } from "./empresa";

describe("esquemaFuncionalidadesEmpresa", () => {
    const validar = (funcionalidades: object, limites: object) => {
        return esquemaFuncionalidadesEmpresa.safeParse({ funcionalidades, limites }).success;
    };

    it("aceita chave sem valor, que segue o plano", () => {
        expect(validar({ follow_up: undefined }, { orcamentos_por_dia: undefined, orcamentos_por_mes: null })).toBe(
            true,
        );
    });

    it("recusa número faltando e chave desconhecida", () => {
        expect(validar({}, { orcamentos_por_mes: Number.NaN })).toBe(false);
        expect(validar({ inventada: true }, {})).toBe(false);
    });
});
