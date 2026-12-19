import { esquemaFiltrosAuditorias } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "./auditoria.util";

export const list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosAuditorias, request.body);

    return reply.send(await AuditoriaUtil.listar(filtros));
};
