import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { limparDados } from "../../utils/testes/limpar-dados";
import { montarSaude } from "./saude.util";

let app: FastifyInstance;

beforeAll(async () => {
    app = await criarApp();
});

afterAll(async () => {
    await app.close();
});

beforeEach(async () => {
    await limparDados();
});

describe("GET /health", () => {
    it("responde 200 com Postgres, Redis e a fila de falhas", async () => {
        const resposta = await app.inject({ method: "GET", url: "/health" });

        expect(resposta.statusCode).toBe(200);
        expect(resposta.json()).toEqual({
            status: "ok",
            servicos: { postgres: true, redis: true },
            fila_falhas: { total: 0, limite: 10 },
        });
    });

    it("devolve o request_id no cabeçalho", async () => {
        const resposta = await app.inject({ method: "GET", url: "/health" });

        expect(resposta.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
    });
});

describe("montarSaude", () => {
    it("fica fora do ar sem Postgres ou sem Redis", () => {
        expect(montarSaude({ postgres: false, redis: true, falhas: 0 }).status).toBe("fora");
        expect(montarSaude({ postgres: true, redis: false, falhas: null }).status).toBe("fora");
    });

    it("alerta com a fila de falhas acima do limite", () => {
        expect(montarSaude({ postgres: true, redis: true, falhas: 11 }).status).toBe("alerta");
        expect(montarSaude({ postgres: true, redis: true, falhas: 10 }).status).toBe("ok");
    });
});
