import { PermissaoAdmin } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPermissao } from "../../utils/autenticacao";
import * as AuditoriaController from "./auditoria.controller";

export const rotasAuditorias = async (app: FastifyInstance) => {
    app.post(
        "/auditorias/list",
        { preHandler: exigirPermissao(PermissaoAdmin.AUDITORIA_VISUALIZAR) },
        AuditoriaController.list,
    );
};
