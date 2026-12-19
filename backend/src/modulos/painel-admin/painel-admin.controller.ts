import type { FastifyReply, FastifyRequest } from "fastify";

import * as PainelAdminUtil from "./painel-admin.util";

export const get = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await PainelAdminUtil.montar());
};
