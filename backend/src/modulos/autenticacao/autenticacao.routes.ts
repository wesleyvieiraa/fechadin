import type { FastifyInstance } from "fastify";

import * as SessaoSuporteController from "../suporte/sessao-suporte.controller";
import * as AutenticacaoController from "./autenticacao.controller";

/** Rotas de `/web` acessíveis sem sessão. */
export const rotasLogin = async (app: FastifyInstance) => {
    app.post("/login", AutenticacaoController.login);
    app.post("/login/codigo", AutenticacaoController.enviarCodigoLogin);
    app.post("/login/whatsapp", AutenticacaoController.loginWhatsapp);
    app.post("/redefinir-senha/codigo", AutenticacaoController.enviarCodigoSenha);
    app.post("/redefinir-senha/conferir", AutenticacaoController.conferirCodigoSenha);
    app.post("/redefinir-senha", AutenticacaoController.redefinirSenha);
    app.post("/logout", AutenticacaoController.logout);
    app.post("/suporte/entrar", SessaoSuporteController.abrirSessao);
};

export const rotasSessao = async (app: FastifyInstance) => {
    app.get("/sessao", AutenticacaoController.getSessao);
    app.post(
        "/sessao/senha",
        { config: { aceita_senha_provisoria: true } },
        AutenticacaoController.trocarSenhaProvisoria,
    );
};
