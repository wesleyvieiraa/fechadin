import { esquemaFiltrosAssinaturasAdmin, esquemaFiltrosFaturasAdmin } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { validarRequest } from "../../utils/validacao";
import * as AssinaturaAdminUtil from "./assinatura-admin.util";
import * as FaturaAdminUtil from "./fatura-admin.util";

export const listarAssinaturas = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosAssinaturasAdmin, request.body);

    return reply.send(await AssinaturaAdminUtil.listar(filtros));
};

export const listarFaturas = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosFaturasAdmin, request.body);

    return reply.send(await FaturaAdminUtil.listar(filtros));
};
