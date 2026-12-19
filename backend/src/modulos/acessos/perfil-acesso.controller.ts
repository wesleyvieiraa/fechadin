import { esquemaPerfilAcesso } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import { esquemaParametrosPerfil } from "./acessos.schemas";
import * as PerfilAcessoUtil from "./perfil-acesso.util";

const ENTIDADE = "perfis_acesso";

export const list = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await PerfilAcessoUtil.listar());
};

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    const { perfil_id } = validarRequest(esquemaParametrosPerfil, request.params);

    return reply.send(await PerfilAcessoUtil.buscar(db, perfil_id));
};

export const store = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaPerfilAcesso, request.body);

    const perfil = await db.transaction(async (transacao) => {
        const criado = await PerfilAcessoUtil.criar(transacao, request.administrador, dados);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "criar",
            entidade: ENTIDADE,
            entidade_id: criado.id,
            depois: PerfilAcessoUtil.resumir(criado),
            ip: obterIp(request),
        });

        return criado;
    });

    return reply.send(perfil);
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { perfil_id } = validarRequest(esquemaParametrosPerfil, request.params);
    const dados = validarRequest(esquemaPerfilAcesso, request.body);

    const perfil = await db.transaction(async (transacao) => {
        const { antes, depois } = await PerfilAcessoUtil.editar(transacao, request.administrador, perfil_id, dados);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "editar",
            entidade: ENTIDADE,
            entidade_id: perfil_id,
            antes: PerfilAcessoUtil.resumir(antes),
            depois: PerfilAcessoUtil.resumir(depois),
            ip: obterIp(request),
        });

        return depois;
    });

    return reply.send(perfil);
};

export const destroy = async (request: FastifyRequest, reply: FastifyReply) => {
    const { perfil_id } = validarRequest(esquemaParametrosPerfil, request.params);

    await db.transaction(async (transacao) => {
        const excluido = await PerfilAcessoUtil.excluir(transacao, request.administrador, perfil_id);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "excluir",
            entidade: ENTIDADE,
            entidade_id: perfil_id,
            antes: PerfilAcessoUtil.resumir(excluido),
            ip: obterIp(request),
        });
    });

    return reply.status(204).send();
};
