import type { FastifyInstance } from "fastify";

import * as AutenticacaoAdminController from "./autenticacao-admin.controller";

/** Rotas de `/admin` acessíveis sem sessão. */
export const rotasLoginAdmin = async (app: FastifyInstance) => {
    app.post("/login", AutenticacaoAdminController.login);
    app.post("/login/codigo", AutenticacaoAdminController.confirmarCodigo);
    app.post("/logout", AutenticacaoAdminController.logout);
};

export const rotasSessaoAdmin = async (app: FastifyInstance) => {
    app.get("/sessao", AutenticacaoAdminController.getSessao);
};
