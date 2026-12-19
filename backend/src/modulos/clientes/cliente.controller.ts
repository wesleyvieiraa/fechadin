import { esquemaCliente, esquemaFiltrosClientes } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { validarRequest } from "../../utils/validacao";
import * as ClienteUtil from "./cliente.util";
import { esquemaParametrosCliente } from "./clientes.schemas";

export const list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosClientes, request.body);

    return reply.send(await ClienteUtil.listar(request.usuario.empresa_id, filtros));
};

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    const { cliente_id } = validarRequest(esquemaParametrosCliente, request.params);

    return reply.send(await ClienteUtil.buscar(request.usuario.empresa_id, cliente_id));
};

export const store = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaCliente, request.body);
    const { empresa_id } = request.usuario;

    const clienteId = await db.transaction((transacao) => ClienteUtil.criar(transacao, empresa_id, dados));

    return reply.send(await ClienteUtil.buscar(empresa_id, clienteId));
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { cliente_id } = validarRequest(esquemaParametrosCliente, request.params);
    const dados = validarRequest(esquemaCliente, request.body);
    const { empresa_id } = request.usuario;

    await db.transaction((transacao) => ClienteUtil.editar(transacao, empresa_id, cliente_id, dados));

    return reply.send(await ClienteUtil.buscar(empresa_id, cliente_id));
};

export const destroy = async (request: FastifyRequest, reply: FastifyReply) => {
    const { cliente_id } = validarRequest(esquemaParametrosCliente, request.params);

    await ClienteUtil.excluir(request.usuario.empresa_id, cliente_id);

    return reply.status(204).send();
};
