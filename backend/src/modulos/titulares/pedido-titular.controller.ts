import {
    AcaoAuditoria,
    EntidadeAuditoria,
    esquemaBuscaTitular,
    esquemaFiltrosPedidosTitular,
    esquemaPedidoTitular,
} from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import * as PedidoTitularUtil from "./pedido-titular.util";
import { enfileirarEncaminhamento } from "./titulares.jobs";

export const buscar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { contato } = validarRequest(esquemaBuscaTitular, request.body);

    return reply.send(await PedidoTitularUtil.buscar(contato));
};

export const list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosPedidosTitular, request.body);

    return reply.send(await PedidoTitularUtil.listar(filtros));
};

/** Grava o pedido e, depois do commit, manda o e-mail ao dono da empresa. */
export const store = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaPedidoTitular, request.body);

    const pedido = await db.transaction(async (transacao) => {
        const criado = await PedidoTitularUtil.registrar(transacao, dados, request.administrador.id);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: AcaoAuditoria.ENCAMINHAR,
            entidade: EntidadeAuditoria.PEDIDOS_TITULAR,
            entidade_id: criado.id,
            depois: { tipo: criado.tipo, empresa_id: criado.empresa_id },
            ip: obterIp(request),
        });

        return criado;
    });

    await enfileirarEncaminhamento({ pedido_titular_id: pedido.id, empresa_id: dados.empresa_id });

    return reply.status(204).send();
};
