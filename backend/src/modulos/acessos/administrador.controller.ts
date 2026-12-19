import { esquemaEdicaoAdministrador, esquemaFiltrosAdministradores, esquemaNovoAdministrador } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import { esquemaParametrosAdministrador } from "./acessos.schemas";
import * as GestaoAdministradorUtil from "./gestao-administrador.util";

const ENTIDADE = "administradores";

export const list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosAdministradores, request.body);

    return reply.send(await GestaoAdministradorUtil.listar(filtros));
};

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    const { administrador_id } = validarRequest(esquemaParametrosAdministrador, request.params);

    return reply.send(await GestaoAdministradorUtil.buscar(db, administrador_id));
};

export const store = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaNovoAdministrador, request.body);

    const criado = await db.transaction(async (transacao) => {
        const resultado = await GestaoAdministradorUtil.criar(transacao, request.administrador, dados);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "criar",
            entidade: ENTIDADE,
            entidade_id: resultado.administrador.id,
            depois: GestaoAdministradorUtil.resumir(resultado.administrador),
            ip: obterIp(request),
        });

        return resultado;
    });

    return reply.send(criado);
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { administrador_id } = validarRequest(esquemaParametrosAdministrador, request.params);
    const dados = validarRequest(esquemaEdicaoAdministrador, request.body);

    const administrador = await db.transaction(async (transacao) => {
        const { antes, depois } = await GestaoAdministradorUtil.editar(
            transacao,
            request.administrador,
            administrador_id,
            dados,
        );

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "editar",
            entidade: ENTIDADE,
            entidade_id: administrador_id,
            antes: GestaoAdministradorUtil.resumir(antes),
            depois: { ...GestaoAdministradorUtil.resumir(depois), trocou_senha: dados.senha !== "" },
            ip: obterIp(request),
        });

        return depois;
    });

    return reply.send(administrador);
};

export const redefinir2fa = async (request: FastifyRequest, reply: FastifyReply) => {
    const { administrador_id } = validarRequest(esquemaParametrosAdministrador, request.params);

    const segredo = await db.transaction(async (transacao) => {
        const novo = await GestaoAdministradorUtil.redefinir2fa(transacao, request.administrador, administrador_id);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "redefinir_2fa",
            entidade: ENTIDADE,
            entidade_id: administrador_id,
            ip: obterIp(request),
        });

        return novo;
    });

    return reply.send(segredo);
};

export const destroy = async (request: FastifyRequest, reply: FastifyReply) => {
    const { administrador_id } = validarRequest(esquemaParametrosAdministrador, request.params);

    await db.transaction(async (transacao) => {
        const excluido = await GestaoAdministradorUtil.excluir(transacao, request.administrador, administrador_id);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "excluir",
            entidade: ENTIDADE,
            entidade_id: administrador_id,
            antes: GestaoAdministradorUtil.resumir(excluido),
            ip: obterIp(request),
        });
    });

    return reply.status(204).send();
};
