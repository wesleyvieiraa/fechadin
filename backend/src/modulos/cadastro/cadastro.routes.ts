import type { FastifyInstance } from "fastify";

import * as CadastroController from "./cadastro.controller";

/** Rotas chamadas pela landing, sem sessão. */
export const rotasCadastro = async (app: FastifyInstance) => {
    app.get("/cadastro/opcoes", CadastroController.getOpcoes);
    app.post("/cadastro/codigo", CadastroController.enviarCodigo);
    app.post("/cadastro", CadastroController.store);
};
