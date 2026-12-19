import type { FastifyInstance } from "fastify";

import * as PainelController from "./painel.controller";

export const rotasPainel = async (app: FastifyInstance) => {
    app.get("/painel", PainelController.get);
};
