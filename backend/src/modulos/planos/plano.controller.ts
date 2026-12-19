import { esquemaFiltrosPlanos, esquemaPlano } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import * as PlanoUtil from "./plano.util";
import { esquemaParametrosPlano } from "./planos.schemas";

const ENTIDADE = "planos";

export const list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosPlanos, request.body);

    return reply.send(await PlanoUtil.listar(filtros));
};

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    const { plano_id } = validarRequest(esquemaParametrosPlano, request.params);

    return reply.send(await PlanoUtil.buscar(db, plano_id));
};

export const store = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaPlano, request.body);

    const plano = await db.transaction(async (transacao) => {
        const criado = await PlanoUtil.criar(transacao, dados);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "criar",
            entidade: ENTIDADE,
            entidade_id: criado.id,
            depois: PlanoUtil.resumir(criado),
            ip: obterIp(request),
        });

        return criado;
    });

    return reply.send(plano);
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { plano_id } = validarRequest(esquemaParametrosPlano, request.params);
    const dados = validarRequest(esquemaPlano, request.body);

    const plano = await db.transaction(async (transacao) => {
        const { antes, depois } = await PlanoUtil.editar(transacao, plano_id, dados);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "editar",
            entidade: ENTIDADE,
            entidade_id: plano_id,
            antes: PlanoUtil.resumir(antes),
            depois: PlanoUtil.resumir(depois),
            ip: obterIp(request),
        });

        return depois;
    });

    return reply.send(plano);
};

export const arquivar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { plano_id } = validarRequest(esquemaParametrosPlano, request.params);

    const plano = await db.transaction(async (transacao) => {
        const { antes, depois } = await PlanoUtil.definirArquivado(transacao, plano_id, true);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "arquivar",
            entidade: ENTIDADE,
            entidade_id: plano_id,
            antes: PlanoUtil.resumir(antes),
            depois: PlanoUtil.resumir(depois),
            ip: obterIp(request),
        });

        return depois;
    });

    return reply.send(plano);
};

export const desarquivar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { plano_id } = validarRequest(esquemaParametrosPlano, request.params);

    const plano = await db.transaction(async (transacao) => {
        const { antes, depois } = await PlanoUtil.definirArquivado(transacao, plano_id, false);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "desarquivar",
            entidade: ENTIDADE,
            entidade_id: plano_id,
            antes: PlanoUtil.resumir(antes),
            depois: PlanoUtil.resumir(depois),
            ip: obterIp(request),
        });

        return depois;
    });

    return reply.send(plano);
};
