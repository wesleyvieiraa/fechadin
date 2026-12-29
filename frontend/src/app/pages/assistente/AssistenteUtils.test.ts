import type { DadosEmpresa } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import { montarCondicoes } from "./AssistenteUtils";

describe("montarCondicoes", () => {
    it("deixa vazio o que a empresa ainda não preencheu", () => {
        const empresa = { validade_padrao_dias: null, observacoes_padrao: null } as DadosEmpresa;

        expect(montarCondicoes(empresa)).toEqual({ validade_padrao_dias: undefined, observacoes_padrao: "" });
        expect(montarCondicoes({ ...empresa, validade_padrao_dias: 15 }).validade_padrao_dias).toBe(15);
    });
});
