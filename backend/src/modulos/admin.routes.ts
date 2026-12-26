import cors from "@fastify/cors";
import type { FastifyInstance } from "fastify";

import { env } from "../config/env";
import { autenticarAdmin } from "../utils/autenticacao";
import { exigirOrigem } from "../utils/requisicao";
import { rotasAcessos } from "./acessos/acessos.routes";
import { rotasAtendimentosAdmin } from "./atendimentos/atendimentos.routes";
import { rotasAuditorias } from "./auditorias/auditorias.routes";
import { rotasLoginAdmin, rotasSessaoAdmin } from "./autenticacao-admin/autenticacao-admin.routes";
import { rotasConfiguracoes } from "./configuracoes/configuracoes.routes";
import { rotasBlog } from "./blog/blog.routes";
import { rotasCupons } from "./cupons/cupons.routes";
import { rotasEmpresas } from "./empresas/empresas.routes";
import { rotasCobranca } from "./cobranca/cobranca.routes";
import { rotasIa } from "./ia/ia.routes";
import { rotasNotificacoesAdmin } from "./notificacoes-admin/notificacoes-admin.routes";
import { rotasPainelAdmin } from "./painel-admin/painel-admin.routes";
import { rotasPlanos } from "./planos/planos.routes";
import { rotasSistema } from "./sistema/sistema.routes";
import { rotasTitulares } from "./titulares/titulares.routes";

/** Rotas que exigem sessão: módulo novo do admin é registrado aqui e já nasce autenticado. */
const rotasProtegidas = async (app: FastifyInstance) => {
    app.addHook("preHandler", autenticarAdmin);

    await app.register(rotasSessaoAdmin);
    await app.register(rotasAcessos);
    await app.register(rotasPlanos);
    await app.register(rotasBlog);
    await app.register(rotasCupons);
    await app.register(rotasEmpresas);
    await app.register(rotasConfiguracoes);
    await app.register(rotasIa);
    await app.register(rotasCobranca);
    await app.register(rotasNotificacoesAdmin);
    await app.register(rotasPainelAdmin);
    await app.register(rotasSistema);
    await app.register(rotasAuditorias);
    await app.register(rotasTitulares);
    await app.register(rotasAtendimentosAdmin);
};

/** Superfície `/admin`: CORS e checagem de origem só para o painel administrativo. */
export const rotasAdmin = async (app: FastifyInstance) => {
    await app.register(cors, {
        origin: new URL(env.ADMIN_URL).origin,
        credentials: true,
        methods: ["GET", "POST", "PATCH", "DELETE"],
    });
    app.addHook("onRequest", exigirOrigem(env.ADMIN_URL));

    await app.register(rotasLoginAdmin);
    await app.register(rotasProtegidas);
};
