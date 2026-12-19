import type { FastifyReply, FastifyRequest } from "fastify";

import * as SaudeUtil from "./saude.util";

/** 503 só com Postgres ou Redis fora; a fila de falhas acima do limite responde 200 com `status: "alerta"`. */
export const verificar = async (_request: FastifyRequest, reply: FastifyReply) => {
    const saude = SaudeUtil.montarSaude(await SaudeUtil.verificarServicos());

    return reply.status(saude.status === "fora" ? 503 : 200).send(saude);
};
