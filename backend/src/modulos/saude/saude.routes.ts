import type { FastifyInstance } from "fastify";

import * as SaudeController from "./saude.controller";

export const rotasSaude = async (app: FastifyInstance) => {
    app.get("/health", SaudeController.verificar);
};
