import cookie from "@fastify/cookie";
import { randomUUID } from "node:crypto";

import Fastify, { type FastifyBaseLogger } from "fastify";

import { env } from "./config/env";
import { logger } from "./config/logger";
import { rotasAdmin } from "./modulos/admin.routes";
import { rotasArquivosLocais } from "./modulos/arquivos/arquivos.routes";
import { rotasPublico } from "./modulos/publico.routes";
import { rotasSaude } from "./modulos/saude/saude.routes";
import { rotasSite } from "./modulos/site.routes";
import { rotasBullBoard } from "./modulos/sistema/bull-board.routes";
import { rotasWebhooks } from "./modulos/webhooks.routes";
import { rotasWeb } from "./modulos/web.routes";
import { type ContextoExecucao, executarComContexto } from "./utils/contexto-execucao";
import { tratarErro } from "./utils/erros";

declare module "fastify" {
    interface FastifyRequest {
        /** Ids da requisição para os logs e o Sentry; `empresa_id` entra depois da autenticação. */
        contextoExecucao: ContextoExecucao;
    }
}

/** Monta a instância do Fastify com plugins e rotas; usada pelo entrypoint da API e pelos testes. */
export const criarApp = async () => {
    const app = Fastify({
        loggerInstance: logger as FastifyBaseLogger,
        genReqId: () => randomUUID(),
        requestIdLogLabel: "request_id",
        trustProxy: true,
    });

    // A leitura do corpo roda fora do contexto aberto no onRequest: o preValidation reabre o mesmo objeto.
    app.decorateRequest("contextoExecucao");
    app.addHook("onRequest", (request, reply, done) => {
        request.contextoExecucao = { request_id: request.id };
        reply.header("x-request-id", request.id);
        executarComContexto(request.contextoExecucao, done);
    });
    app.addHook("preValidation", (request, _reply, done) => {
        executarComContexto(request.contextoExecucao, done);
    });

    app.setErrorHandler(tratarErro);
    app.setNotFoundHandler((_request, reply) => reply.status(404).send({ errors: ["Rota não encontrada."] }));

    await app.register(cookie);
    app.decorateRequest("administrador");
    app.decorateRequest("usuario");

    await app.register(rotasSaude);
    await app.register(rotasAdmin, { prefix: "/admin" });
    await app.register(rotasBullBoard);
    await app.register(rotasWeb, { prefix: "/web" });
    // O token vai na URL: sem o registro de cada requisição, ele não aparece no log.
    await app.register(rotasPublico, { prefix: "/publico", logLevel: "warn" });

    await app.register(rotasSite, { prefix: "/site" });

    // O endereço de ativação do webhook leva o token de verificação na URL.
    await app.register(rotasWebhooks, { prefix: "/webhooks", logLevel: "warn" });

    if (env.ARMAZENAMENTO_PROVEDOR === "local" && env.NODE_ENV === "development") {
        await app.register(rotasArquivosLocais);
    }

    return app;
};
