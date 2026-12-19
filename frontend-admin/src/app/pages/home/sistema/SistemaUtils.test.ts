import { FILTROS_FILA_FALHAS, SITUACOES_WEBHOOK } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import * as SistemaUtils from "./SistemaUtils";

describe("SistemaUtils", () => {
    it("lê o filtro da URL e volta para o primeiro com valor desconhecido", () => {
        expect(SistemaUtils.lerFiltro("pdf", FILTROS_FILA_FALHAS)).toBe("pdf");
        expect(SistemaUtils.lerFiltro("outra", FILTROS_FILA_FALHAS)).toBe("todas");
        expect(SistemaUtils.lerFiltro(null, SITUACOES_WEBHOOK)).toBe("todos");
    });

    it("mostra só a primeira linha do motivo", () => {
        expect(SistemaUtils.resumirMotivo("Chromium indisponível\n    at render (pdf.ts:10)")).toBe(
            "Chromium indisponível",
        );
        expect(SistemaUtils.resumirMotivo("")).toBe("Sem motivo registrado");
        expect(SistemaUtils.resumirMotivo(null)).toBe("Sem motivo registrado");
    });

    it("deixa reprocessar só o aviso que falhou ou ficou sem job", () => {
        expect(SistemaUtils.podeReprocessarWebhook("falhou")).toBe(true);
        expect(SistemaUtils.podeReprocessarWebhook("sem_job")).toBe(true);
        expect(SistemaUtils.podeReprocessarWebhook("na_fila")).toBe(false);
        expect(SistemaUtils.podeReprocessarWebhook("processado")).toBe(false);
    });
});
