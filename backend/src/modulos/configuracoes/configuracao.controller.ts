import { esquemaConfiguracao } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import * as ConfiguracaoUtil from "./configuracao.util";

export const get = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await ConfiguracaoUtil.buscar(db));
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaConfiguracao, request.body);

    const configuracao = await db.transaction(async (transacao) => {
        const { antes, depois } = await ConfiguracaoUtil.editar(transacao, dados);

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

    return reply.send(configuracao);
};
