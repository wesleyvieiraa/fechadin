import cors from "@fastify/cors";
import type { FastifyInstance } from "fastify";

import { env } from "../config/env";
import { autenticarUsuario, ehLeitura } from "../utils/autenticacao";
import { exigirOrigem, obterIp } from "../utils/requisicao";
import { rotasAssinaturas } from "./assinaturas/assinaturas.routes";
import { rotasAtendimentos } from "./atendimentos/atendimentos.routes";
import { rotasLogin, rotasSessao } from "./autenticacao/autenticacao.routes";
import { rotasCadastro } from "./cadastro/cadastro.routes";
import { rotasCatalogo } from "./catalogo/catalogo.routes";
import { rotasClientes } from "./clientes/clientes.routes";
import { rotasEnderecos } from "./enderecos/enderecos.routes";
import { rotasOrcamentos } from "./orcamentos/orcamentos.routes";
import { rotasPainel } from "./painel/painel.routes";
import { rotasDocumentos, rotasPrivacidade } from "./privacidade/privacidade.routes";
import { rotasRecebimentos } from "./recebimentos/recebimentos.routes";
import * as SessaoSuporteUtil from "./suporte/sessao-suporte.util";
import { rotasTemplates } from "./templates/templates.routes";
import { rotasDadosEmpresa } from "./empresas/dados-empresa.routes";

const rotasLanding = async (app: FastifyInstance) => {
    app.addHook("onRequest", exigirOrigem(env.LANDING_URL));

    await app.register(rotasCadastro);
};

/** Rotas que exigem sessão: módulo novo da plataforma é registrado aqui e já nasce autenticado. */
const rotasProtegidas = async (app: FastifyInstance) => {
    app.addHook("preHandler", autenticarUsuario);
    // Alteração feita pelo admin na sessão de suporte entra na auditoria depois de concluída.
    app.addHook("onResponse", async (request, reply) => {
        const { usuario } = request;

        if (usuario?.suporte && !ehLeitura(request) && reply.statusCode < 400) {
            await SessaoSuporteUtil.registrarAlteracao(usuario.suporte, usuario.empresa_id, {
                metodo: request.method,
                rota: request.routeOptions.url ?? request.url,
                ip: obterIp(request),
            });
        }
    });

    await app.register(rotasSessao);
    await app.register(rotasAssinaturas);
    await app.register(rotasAtendimentos);
    await app.register(rotasDadosEmpresa);
    await app.register(rotasCatalogo);
    await app.register(rotasClientes);
    await app.register(rotasEnderecos);
    await app.register(rotasOrcamentos);
    await app.register(rotasPainel);
    await app.register(rotasDocumentos);
    await app.register(rotasPrivacidade);
    await app.register(rotasRecebimentos);
    await app.register(rotasTemplates);
};

const rotasPlataforma = async (app: FastifyInstance) => {
    app.addHook("onRequest", exigirOrigem(env.APP_URL));

    await app.register(rotasLogin);
    await app.register(rotasProtegidas);
};

/** Superfície `/web`: CORS para a plataforma e a landing; cada grupo só aceita escrita do seu site. */
export const rotasWeb = async (app: FastifyInstance) => {
    await app.register(cors, {
        origin: [env.APP_URL, env.LANDING_URL].map((url) => new URL(url).origin),
        credentials: true,
        methods: ["GET", "POST", "PATCH", "DELETE"],
    });

    await app.register(rotasLanding);
    await app.register(rotasPlataforma);
};
