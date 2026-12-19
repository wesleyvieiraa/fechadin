import cors from "@fastify/cors";
import type { FastifyInstance, FastifyRequest } from "fastify";

import { env } from "../config/env";
import { exigirOrigem, limitarTentativas, obterIp } from "../utils/requisicao";
import { rotasOrcamentosPublicos } from "./orcamentos/orcamentos-publicos.routes";

const JANELA_SEGUNDOS = 10 * 60;
const MAXIMO_LEITURAS = 300;
const MAXIMO_ESCRITAS = 30;

const limitarPorIp = async (request: FastifyRequest) => {
    const leitura = request.method === "GET";

    await limitarTentativas(
        `publico:${leitura ? "leitura" : "escrita"}:${obterIp(request)}`,
        leitura ? MAXIMO_LEITURAS : MAXIMO_ESCRITAS,
        JANELA_SEGUNDOS,
    );
};

/** Superfície `/publico`: sem sessão, aberta só para a página da plataforma, com limite por IP e sem cache. */
export const rotasPublico = async (app: FastifyInstance) => {
    await app.register(cors, { origin: new URL(env.APP_URL).origin, methods: ["GET", "POST"] });

    app.addHook("onRequest", exigirOrigem(env.APP_URL));
    app.addHook("onRequest", limitarPorIp);
    app.addHook("onSend", async (_request, reply) => {
        reply.header("cache-control", "no-store").header("x-robots-tag", "noindex");
    });

    await app.register(rotasOrcamentosPublicos);
};
