import { esquemaFiltrosCustosIa } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { validarRequest } from "../../utils/validacao";
import * as CustoIaUtil from "./custo-ia.util";

export const relatorio = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosCustosIa, request.body);

    return reply.send(await CustoIaUtil.gerarRelatorio(filtros));
};
