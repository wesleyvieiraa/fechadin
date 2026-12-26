import { esquemaTemplate, esquemaTemplateBasico } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { validarRequest } from "../../utils/validacao";
import * as TemplateUtil from "./template.util";

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await TemplateUtil.buscar(request.usuario.empresa_id));
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaTemplate, request.body);
    const { empresa_id } = request.usuario;

    await TemplateUtil.salvar(empresa_id, dados);

    return reply.send(await TemplateUtil.buscar(empresa_id));
};

export const updateBasico = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaTemplateBasico, request.body);
    const { empresa_id } = request.usuario;

    await TemplateUtil.salvar(empresa_id, dados);

    return reply.send(await TemplateUtil.buscar(empresa_id));
};
