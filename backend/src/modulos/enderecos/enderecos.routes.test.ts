import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { CEP_FORA_DO_AR } from "../../integracoes/cep/cep.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as PlanoUtil from "../planos/plano.util";

let app: FastifyInstance;
let token: string;

const buscar = (cep: string, cookies: Record<string, string> = { fechadin_sessao: token }) => {
    return app.inject({ url: `/web/ceps/${cep}`, cookies });
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();
    await cadastrarEmpresa({ plano_id: (await PlanoUtil.listarPublicos())[0]!.id });

    const resposta = await app.inject({
        method: "POST",
        url: "/web/login",
        headers: { origin: env.APP_URL },
        payload: { email: "joao@empresa.test", senha: "senha-de-teste" },
    });

    token = resposta.cookies[0]!.value;
});

afterAll(() => app.close());

describe("GET /web/ceps/:cep", () => {
    it("devolve o endereço do CEP", async () => {
        const resposta = await buscar("84010000");

        expect(resposta.statusCode).toBe(200);
        expect(resposta.json()).toEqual({
            logradouro: "Rua das Flores",
            bairro: "Centro",
            cidade: "Ponta Grossa",
            uf: "PR",
        });
    });

    it("diferencia CEP inválido, inexistente e serviço fora do ar", async () => {
        expect((await buscar("84010-000")).statusCode).toBe(422);
        expect((await buscar("00000000")).statusCode).toBe(404);
        expect((await buscar(CEP_FORA_DO_AR)).statusCode).toBe(503);
    });

    it("exige sessão", async () => {
        expect((await buscar("84010000", {})).statusCode).toBe(401);
    });

    it("limita as consultas por empresa", async () => {
        for (let i = 0; i < 60; i++) {
            await buscar("84010000");
        }

        expect((await buscar("84010000")).statusCode).toBe(429);
    });
});
