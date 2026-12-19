import type { Auditoria } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import * as AuditoriaUtils from "./AuditoriaUtils";

describe("listarMudancas", () => {
    it("mostra só os campos que mudaram, inclusive os que entraram ou saíram", () => {
        const mudancas = AuditoriaUtils.listarMudancas({
            antes: { nome: "Essencial", ativo: true, limites: { por_mes: 30 }, sobra: 1 },
            depois: { nome: "Essencial", ativo: false, limites: { por_mes: 60 }, nova: "x" },
        });

        expect(mudancas).toEqual([
            { campo: "ativo", antes: "Sim", depois: "Não" },
            { campo: "limites", antes: '{\n  "por_mes": 30\n}', depois: '{\n  "por_mes": 60\n}' },
            { campo: "sobra", antes: "1", depois: "-" },
            { campo: "nova", antes: "-", depois: "x" },
        ]);
    });

    it("mostra centavos em reais", () => {
        const [mudanca] = AuditoriaUtils.listarMudancas({
            antes: { preco_centavos: 3990 },
            depois: { preco_centavos: 4990 },
        });

        expect(mudanca?.antes.replace(/\s/g, " ")).toBe("R$ 39,90");
        expect(mudanca?.depois.replace(/\s/g, " ")).toBe("R$ 49,90");
    });

    it("sem antes nem depois, não há mudança", () => {
        expect(AuditoriaUtils.listarMudancas({ antes: null, depois: null })).toEqual([]);
    });
});

describe("descreverAlvo", () => {
    const criar = (dados: Partial<Auditoria>) => ({ alvo_nome: null, entidade_id: null, ...dados }) as Auditoria;

    it("usa o nome, avisa o registro excluído e mostra hífen sem registro", () => {
        expect(AuditoriaUtils.descreverAlvo(criar({ alvo_nome: "Ana Reformas" }))).toBe("Ana Reformas");
        expect(AuditoriaUtils.descreverAlvo(criar({ entidade_id: "01a2" }))).toBe("Registro excluído");
        expect(AuditoriaUtils.descreverAlvo(criar({}))).toBe("-");
    });
});

describe("lerArea", () => {
    it("aceita só as áreas conhecidas", () => {
        expect(AuditoriaUtils.lerArea("ia")).toBe("ia");
        expect(AuditoriaUtils.lerArea("financeiro")).toBe("todas");
        expect(AuditoriaUtils.lerArea(null)).toBe("todas");
    });
});
