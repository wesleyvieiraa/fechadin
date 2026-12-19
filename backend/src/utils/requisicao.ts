import type { FastifyRequest } from "fastify";

import { env } from "../config/env";
import { redis } from "../config/redis";
import { ErroApi } from "./erros";

export const METODOS_LEITURA = ["GET", "HEAD", "OPTIONS"];

/** IP do visitante. Em produção vem de `CF-Connecting-IP`, porque só a Cloudflare alcança o servidor. */
export const obterIp = (request: FastifyRequest): string => {
    const ipCloudflare = request.headers["cf-connecting-ip"];

    return env.NODE_ENV === "production" && typeof ipCloudflare === "string" ? ipCloudflare : request.ip;
};

/** IP e navegador de quem fez a requisição; o navegador é cortado em 500 caracteres. */
export const obterVisitante = (request: FastifyRequest) => ({
    ip: obterIp(request),
    user_agent: request.headers["user-agent"]?.slice(0, 500) ?? null,
});

/** Cria um hook que recusa com 403 a escrita cujo `Origin` não é o do front esperado (proteção CSRF). */
export const exigirOrigem = (urlFront: string) => {
    const origemEsperada = new URL(urlFront).origin;

    return async (request: FastifyRequest) => {
        if (!METODOS_LEITURA.includes(request.method) && request.headers.origin !== origemEsperada) {
            throw new ErroApi(403, "Origem da requisição não permitida.");
        }
    };
};

/** Recusa com 403 a escrita cujo `Origin` não é o próprio endereço da API (telas servidas por ela, como o Bull Board). */
export const exigirMesmaOrigem = async (request: FastifyRequest) => {
    const origemPropria = `${request.protocol}://${request.headers.host}`;

    if (!METODOS_LEITURA.includes(request.method) && request.headers.origin !== origemPropria) {
        throw new ErroApi(403, "Origem da requisição não permitida.");
    }
};

/** Conta uma tentativa na janela fixa e lança `ErroApi` 429 quando passa de `maximo`. */
export const limitarTentativas = async (chave: string, maximo: number, janelaSegundos: number) => {
    const chaveRedis = `limite:${chave}`;
    const respostas = await redis.multi().incr(chaveRedis).expire(chaveRedis, janelaSegundos, "NX").exec();
    const tentativas = Number(respostas?.[0]?.[1]);

    if (tentativas > maximo) {
        throw new ErroApi(429, "Muitas tentativas. Aguarde alguns minutos e tente de novo.");
    }
};

export const limparTentativas = async (chave: string) => {
    await redis.del(`limite:${chave}`);
};
