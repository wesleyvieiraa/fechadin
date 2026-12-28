import { FILTROS_FILA_FALHAS, OperacaoGateway, SITUACOES_WEBHOOK } from "@fechadin/shared";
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

    it("mostra o resultado de cada chamada ao gateway", () => {
        const obter = (status: number | null, operacao: OperacaoGateway = OperacaoGateway.GERAR_PIX) => {
            return SistemaUtils.obterCarimboGateway({ operacao, status_http: status }).rotulo;
        };

        expect([200, 400, 503, null].map((codigo) => obter(codigo))).toEqual([
            "Aceita",
            "Recusada",
            "Falhou",
            "Sem resposta",
        ]);
        expect(obter(401, OperacaoGateway.RECEBER_AVISO)).toBe("Token inválido");
        expect(obter(200, OperacaoGateway.RECEBER_AVISO)).toBe("Não tratado");
    });

    it("explica a recusa pelo código ou pelo status", () => {
        const recusa = { operacao: OperacaoGateway.GERAR_PIX, status_http: 404 };

        expect(SistemaUtils.obterMotivoGateway({ ...recusa, erro: "invalid_action" })).toBe("invalid_action");
        expect(SistemaUtils.obterMotivoGateway({ ...recusa, erro: null })).toBe("HTTP 404");
        expect(SistemaUtils.obterMotivoGateway({ ...recusa, status_http: 200, erro: null })).toBeNull();
        expect(
            SistemaUtils.obterMotivoGateway({
                operacao: OperacaoGateway.RECEBER_AVISO,
                status_http: 401,
                erro: "token_invalido",
            }),
        ).toBeNull();
    });

    it("deixa reprocessar só o aviso que falhou ou ficou sem job", () => {
        expect(SistemaUtils.podeReprocessarWebhook("falhou")).toBe(true);
        expect(SistemaUtils.podeReprocessarWebhook("sem_job")).toBe(true);
        expect(SistemaUtils.podeReprocessarWebhook("na_fila")).toBe(false);
        expect(SistemaUtils.podeReprocessarWebhook("processado")).toBe(false);
    });
});
