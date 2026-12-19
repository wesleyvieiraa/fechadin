import type { FastifyInstance } from "fastify";

import * as PainelAdminController from "./painel-admin.controller";

export const rotasPainelAdmin = async (app: FastifyInstance) => {
    app.get("/painel", PainelAdminController.get);
};
