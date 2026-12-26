import type { FastifyInstance, FastifyRequest } from "fastify";

import { limitarTentativas, obterIp } from "../utils/requisicao";
import * as BlogController from "./blog/blog.controller";

const JANELA_SEGUNDOS = 10 * 60;
const MAXIMO_LEITURAS = 120;

const limitarPorIp = async (request: FastifyRequest) => {
    await limitarTentativas(`site:${obterIp(request)}`, MAXIMO_LEITURAS, JANELA_SEGUNDOS);
};

/** Superfície `/site`: só leitura, sem sessão e sem CORS, para o build da landing. */
export const rotasSite = async (app: FastifyInstance) => {
    app.addHook("onRequest", limitarPorIp);

    app.get("/blog/posts", BlogController.listarPublicados);
};
