import type { FastifyReply, FastifyRequest } from "fastify";

import * as PainelUtil from "./painel.util";

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await PainelUtil.montar(request.usuario.empresa_id));
};
