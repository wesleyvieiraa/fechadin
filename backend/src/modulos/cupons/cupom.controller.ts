import {
    AcaoAuditoria,
    EntidadeAuditoria,
    esquemaCupom,
    esquemaEdicaoCupom,
    esquemaFiltrosCupons,
    esquemaFiltrosUsosCupom,
} from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import * as CupomUtil from "./cupom.util";
import { esquemaParametrosCupom } from "./cupons.schemas";

export const list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosCupons, request.body);

    return reply.send(await CupomUtil.listar(filtros));
};

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    const { cupom_id } = validarRequest(esquemaParametrosCupom, request.params);

    return reply.send(await CupomUtil.buscar(db, cupom_id));
};

export const listarUsos = async (request: FastifyRequest, reply: FastifyReply) => {
    const { cupom_id } = validarRequest(esquemaParametrosCupom, request.params);
    const filtros = validarRequest(esquemaFiltrosUsosCupom, request.body);

    return reply.send(await CupomUtil.listarUsos(cupom_id, filtros));
};

export const store = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaCupom, request.body);

    const cupom = await db.transaction(async (transacao) => {
        const criado = await CupomUtil.criar(transacao, dados);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: AcaoAuditoria.CRIAR,
            entidade: EntidadeAuditoria.CUPONS,
            entidade_id: criado.id,
            depois: CupomUtil.resumir(criado),
            ip: obterIp(request),
        });

        return criado;
    });

    return reply.send(cupom);
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { cupom_id } = validarRequest(esquemaParametrosCupom, request.params);
    const dados = validarRequest(esquemaEdicaoCupom, request.body);

    const cupom = await db.transaction(async (transacao) => {
        const { antes, depois } = await CupomUtil.editar(transacao, cupom_id, dados);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: AcaoAuditoria.EDITAR,
            entidade: EntidadeAuditoria.CUPONS,
            entidade_id: cupom_id,
            antes: CupomUtil.resumir(antes),
            depois: CupomUtil.resumir(depois),
            ip: obterIp(request),
        });

        return depois;
    });

    return reply.send(cupom);
};

export const ativar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { cupom_id } = validarRequest(esquemaParametrosCupom, request.params);

    const cupom = await db.transaction(async (transacao) => {
        const { antes, depois } = await CupomUtil.definirAtivo(transacao, cupom_id, true);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: AcaoAuditoria.ATIVAR,
            entidade: EntidadeAuditoria.CUPONS,
            entidade_id: cupom_id,
            antes: { codigo: antes.codigo, ativo: antes.ativo },
            depois: { codigo: depois.codigo, ativo: depois.ativo },
            ip: obterIp(request),
        });

        return depois;
    });

    return reply.send(cupom);
};

export const desativar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { cupom_id } = validarRequest(esquemaParametrosCupom, request.params);

    const cupom = await db.transaction(async (transacao) => {
        const { antes, depois } = await CupomUtil.definirAtivo(transacao, cupom_id, false);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: AcaoAuditoria.DESATIVAR,
            entidade: EntidadeAuditoria.CUPONS,
            entidade_id: cupom_id,
            antes: { codigo: antes.codigo, ativo: antes.ativo },
            depois: { codigo: depois.codigo, ativo: depois.ativo },
            ip: obterIp(request),
        });

        return depois;
    });

    return reply.send(cupom);
};

export const destroy = async (request: FastifyRequest, reply: FastifyReply) => {
    const { cupom_id } = validarRequest(esquemaParametrosCupom, request.params);

    await db.transaction(async (transacao) => {
        const cupom = await CupomUtil.excluir(transacao, cupom_id);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: AcaoAuditoria.EXCLUIR,
            entidade: EntidadeAuditoria.CUPONS,
            entidade_id: cupom_id,
            antes: CupomUtil.resumir(cupom),
            ip: obterIp(request),
        });
    });

    return reply.status(204).send();
};
