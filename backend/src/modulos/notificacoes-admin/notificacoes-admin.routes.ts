import { PermissaoAdmin } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPermissao } from "../../utils/autenticacao";
import * as NotificacaoAdminController from "./notificacao-admin.controller";

export const rotasNotificacoesAdmin = async (app: FastifyInstance) => {
    const receber = { preHandler: exigirPermissao(PermissaoAdmin.ALERTAS_RECEBER) };

    app.get("/notificacoes", receber, NotificacaoAdminController.list);
    app.post("/notificacoes/lidas", receber, NotificacaoAdminController.marcarTodasLidas);
    app.post("/notificacoes/:notificacao_id/lida", receber, NotificacaoAdminController.marcarLida);

    app.get("/telegram", receber, NotificacaoAdminController.getTelegram);
    app.post("/telegram/vincular", receber, NotificacaoAdminController.vincularTelegram);
    app.post("/telegram/confirmar", receber, NotificacaoAdminController.confirmarTelegram);
    app.post("/telegram/testar", receber, NotificacaoAdminController.testarTelegram);
    app.delete("/telegram", receber, NotificacaoAdminController.destroyTelegram);
};
