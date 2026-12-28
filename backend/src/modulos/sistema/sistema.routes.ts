import { PermissaoAdmin } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPermissao } from "../../utils/autenticacao";
import * as SistemaController from "./sistema.controller";

const { SISTEMA_VISUALIZAR, SISTEMA_REPROCESSAR } = PermissaoAdmin;

/** Filas, falhas, webhooks e registro do gateway; o Bull Board fica em `bull-board.routes.ts`, fora do escopo de `/admin`. */
export const rotasSistema = async (app: FastifyInstance) => {
    app.get("/sistema/filas", { preHandler: exigirPermissao(SISTEMA_VISUALIZAR) }, SistemaController.listarFilas);
    app.post(
        "/sistema/falhas/list",
        { preHandler: exigirPermissao(SISTEMA_VISUALIZAR) },
        SistemaController.listarFalhas,
    );
    app.post(
        "/sistema/falhas/:fila/:job_id/reprocessar",
        { preHandler: exigirPermissao(SISTEMA_REPROCESSAR) },
        SistemaController.reprocessarFalha,
    );
    app.post(
        "/sistema/webhooks/list",
        { preHandler: exigirPermissao(SISTEMA_VISUALIZAR) },
        SistemaController.listarWebhooks,
    );
    app.post(
        "/sistema/webhooks/:evento_webhook_id/reprocessar",
        { preHandler: exigirPermissao(SISTEMA_REPROCESSAR) },
        SistemaController.reprocessarWebhook,
    );
    app.post(
        "/sistema/gateway/list",
        { preHandler: exigirPermissao(SISTEMA_VISUALIZAR) },
        SistemaController.listarGateway,
    );
};
