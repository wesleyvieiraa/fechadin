import { CAMINHO_TEMPO_REAL, type EventosTempoReal } from "@fechadin/shared";
import { createAdapter } from "@socket.io/redis-adapter";
import type { FastifyInstance } from "fastify";
import { Server } from "socket.io";

import { env } from "../config/env";
import { redis } from "../config/redis";
import * as SessaoUsuarioUtil from "../modulos/autenticacao/sessao-usuario.util";
import * as TempoRealUtil from "./tempo-real.util";

/**
 * Liga o Socket.IO ao servidor HTTP da API. O cookie de sessão é conferido na conexão e define a sala;
 * sem sessão válida, ou vinda de outro site, a conexão é recusada.
 */
export const iniciarTempoReal = (app: FastifyInstance) => {
    const origemPlataforma = new URL(env.APP_URL).origin;
    const assinante = redis.duplicate();
    const servidor = new Server<Record<string, never>, EventosTempoReal>(app.server, {
        path: CAMINHO_TEMPO_REAL,
        serveClient: false,
        // Dois servidores no mesmo HTTP: cada um deixa o upgrade do outro caminho em paz.
        destroyUpgrade: false,
        cors: { origin: origemPlataforma, credentials: true },
        allowRequest: (request, responder) => responder(null, request.headers.origin === origemPlataforma),
        adapter: createAdapter(redis, assinante),
    });

    servidor.use(async (socket, avancar) => {
        try {
            const cookies = app.parseCookie(socket.handshake.headers.cookie ?? "");
            const usuario = await SessaoUsuarioUtil.buscarUsuario(cookies[SessaoUsuarioUtil.COOKIE_SESSAO]);

            if (!usuario) {
                return avancar(new Error("Sessão inválida."));
            }

            await socket.join(TempoRealUtil.montarSalaEmpresa(usuario.empresa_id));

            return avancar();
        } catch (erro) {
            app.log.error(erro);

            return avancar(new Error("Conexão indisponível."));
        }
    });

    assinante.on("error", (erro) => app.log.error(erro));
    // Antes do fechamento do HTTP, que esperaria as conexões abertas.
    app.addHook("preClose", async () => {
        servidor.disconnectSockets(true);
        await servidor.close();
        assinante.disconnect();
    });

    return servidor;
};
