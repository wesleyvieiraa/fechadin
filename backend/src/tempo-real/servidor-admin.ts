import { CAMINHO_TEMPO_REAL_ADMIN, type EventosTempoRealAdmin } from "@fechadin/shared";
import { createAdapter } from "@socket.io/redis-adapter";
import type { FastifyInstance } from "fastify";
import { Server } from "socket.io";

import { env } from "../config/env";
import { redis } from "../config/redis";
import * as SessaoAdminUtil from "../modulos/autenticacao-admin/sessao-admin.util";
import * as TempoRealUtil from "./tempo-real.util";

/**
 * Socket.IO do painel administrativo, no caminho próprio e com o cookie do admin. Todo administrador logado entra na
 * sala `admin`; os eventos levam só ids, e a API confere a permissão de quem busca o dado.
 */
export const iniciarTempoRealAdmin = (app: FastifyInstance) => {
    const origemAdmin = new URL(env.ADMIN_URL).origin;
    const assinante = redis.duplicate();
    const servidor = new Server<Record<string, never>, EventosTempoRealAdmin>(app.server, {
        path: CAMINHO_TEMPO_REAL_ADMIN,
        serveClient: false,
        // Dois servidores no mesmo HTTP: cada um deixa o upgrade do outro caminho em paz.
        destroyUpgrade: false,
        cors: { origin: origemAdmin, credentials: true },
        allowRequest: (request, responder) => responder(null, request.headers.origin === origemAdmin),
        adapter: createAdapter(redis, assinante, { key: TempoRealUtil.PREFIXO_CANAL_ADMIN }),
    });

    servidor.use(async (socket, avancar) => {
        try {
            const cookies = app.parseCookie(socket.handshake.headers.cookie ?? "");
            const administrador = await SessaoAdminUtil.buscarAdministrador(cookies[SessaoAdminUtil.COOKIE_SESSAO]);

            if (!administrador) {
                return avancar(new Error("Sessão inválida."));
            }

            await socket.join(TempoRealUtil.SALA_ADMIN);

            return avancar();
        } catch (erro) {
            app.log.error(erro);

            return avancar(new Error("Conexão indisponível."));
        }
    });

    assinante.on("error", (erro) => app.log.error(erro));
    app.addHook("preClose", async () => {
        servidor.disconnectSockets(true);
        await servidor.close();
        assinante.disconnect();
    });

    return servidor;
};
