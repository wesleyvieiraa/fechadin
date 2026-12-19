import { esquemaLimitesAlertaIa } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import * as AlertaGastoIaUtil from "./alerta-gasto-ia.util";

export const get = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await AlertaGastoIaUtil.buscarLimites(db));
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const limites = validarRequest(esquemaLimitesAlertaIa, request.body);

    const salvos = await db.transaction(async (transacao) => {
        const { antes, depois } = await AlertaGastoIaUtil.editarLimites(transacao, limites);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "editar",
            entidade: "configuracoes",
            antes,
            depois,
            ip: obterIp(request),
        });

        return depois;
    });

    return reply.send(salvos);
};
