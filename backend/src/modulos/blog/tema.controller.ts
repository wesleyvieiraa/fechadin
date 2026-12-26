import { AcaoAuditoria, EntidadeAuditoria, esquemaOrdemTemas, esquemaTemaBlog } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import { JOB_REDIGIR_POST } from "./blog.jobs";
import { esquemaParametrosTema } from "./blog.schemas";
import * as TemaUtil from "./tema.util";

export const list = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await TemaUtil.listar());
};

export const store = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaTemaBlog, request.body);

    await db.transaction(async (transacao) => {
        const tema = await TemaUtil.criar(transacao, dados);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: AcaoAuditoria.CRIAR,
            entidade: EntidadeAuditoria.BLOG_TEMAS,
            entidade_id: tema.id,
            depois: TemaUtil.resumir(tema),
            ip: obterIp(request),
        });
    });

    return reply.send(await TemaUtil.listar());
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { tema_id } = validarRequest(esquemaParametrosTema, request.params);
    const dados = validarRequest(esquemaTemaBlog, request.body);

    await db.transaction(async (transacao) => {
        const { antes, depois } = await TemaUtil.editar(transacao, tema_id, dados);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: AcaoAuditoria.EDITAR,
            entidade: EntidadeAuditoria.BLOG_TEMAS,
            entidade_id: tema_id,
            antes: TemaUtil.resumir(antes),
            depois: TemaUtil.resumir(depois),
            ip: obterIp(request),
        });
    });

    return reply.send(await TemaUtil.listar());
};

export const ordenar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { tema_ids } = validarRequest(esquemaOrdemTemas, request.body);

    await db.transaction(async (transacao) => {
        await TemaUtil.ordenar(transacao, tema_ids);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: AcaoAuditoria.EDITAR,
            entidade: EntidadeAuditoria.BLOG_TEMAS,
            depois: { nome: "Ordem da fila", ordem: tema_ids },
            ip: obterIp(request),
        });
    });

    return reply.send(await TemaUtil.listar());
};

/** Põe a IA para escrever o post do tema agora; o rascunho aparece quando o job termina. */
export const gerar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { tema_id } = validarRequest(esquemaParametrosTema, request.params);

    await db.transaction((transacao) => TemaUtil.travar(transacao, tema_id));
    await TemaUtil.enfileirarRedacao(tema_id, JOB_REDIGIR_POST);

    return reply.send(await TemaUtil.listar());
};

export const destroy = async (request: FastifyRequest, reply: FastifyReply) => {
    const { tema_id } = validarRequest(esquemaParametrosTema, request.params);

    await db.transaction(async (transacao) => {
        const tema = await TemaUtil.excluir(transacao, tema_id);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: AcaoAuditoria.EXCLUIR,
            entidade: EntidadeAuditoria.BLOG_TEMAS,
            entidade_id: tema_id,
            antes: TemaUtil.resumir(tema),
            ip: obterIp(request),
        });
    });

    return reply.status(204).send();
};
