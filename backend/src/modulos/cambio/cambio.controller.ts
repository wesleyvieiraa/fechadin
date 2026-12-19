import { esquemaCambioIa } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import * as CambioUtil from "./cambio.util";

export const get = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await CambioUtil.buscarResumo(db));
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { fator_cambio } = validarRequest(esquemaCambioIa, request.body);

    const cambio = await db.transaction(async (transacao) => {
        const { antes, depois } = await CambioUtil.editarFator(transacao, fator_cambio);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "editar",
            entidade: "configuracoes",
            antes: { fator_cambio: antes.fator_cambio },
            depois: { fator_cambio: depois.fator_cambio },
            ip: obterIp(request),
        });

        return depois;
    });

    return reply.send(cambio);
};
