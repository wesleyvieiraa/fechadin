import {
    AcaoAuditoria,
    EntidadeAuditoria,
    esquemaArquivamentoPost,
    esquemaFiltrosPosts,
    esquemaPost,
    esquemaPrazoRevisao,
} from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db, type Transacao } from "../../db/conexao";
import { obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import { esquemaParametrosPost } from "./blog.schemas";
import * as PostUtil from "./post.util";
import * as PublicacaoUtil from "./publicacao.util";

type Mudanca = { antes: PostUtil.PostGravado; depois: PostUtil.PostGravado };

/** Executa a mudança e a grava na auditoria, na mesma transação. */
const mudar = async (
    request: FastifyRequest,
    acao: AcaoAuditoria,
    aplicar: (transacao: Transacao, postId: string) => Promise<Mudanca>,
) => {
    const { post_id } = validarRequest(esquemaParametrosPost, request.params);

    await db.transaction(async (transacao) => {
        const { antes, depois } = await aplicar(transacao, post_id);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao,
            entidade: EntidadeAuditoria.BLOG_POSTS,
            entidade_id: post_id,
            antes: PostUtil.resumir(antes),
            depois: PostUtil.resumir(depois),
            ip: obterIp(request),
        });
    });

    return post_id;
};

export const list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosPosts, request.body);

    return reply.send(await PostUtil.listar(filtros));
};

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    const { post_id } = validarRequest(esquemaParametrosPost, request.params);

    return reply.send(await PostUtil.buscar(post_id));
};

export const store = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaPost, request.body);

    const post = await db.transaction(async (transacao) => {
        const criado = await PostUtil.criar(transacao, dados);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: AcaoAuditoria.CRIAR,
            entidade: EntidadeAuditoria.BLOG_POSTS,
            entidade_id: criado.id,
            depois: PostUtil.resumir(criado),
            ip: obterIp(request),
        });

        return criado;
    });

    return reply.send(await PostUtil.buscar(post.id));
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaPost, request.body);
    const postId = await mudar(request, AcaoAuditoria.EDITAR, (transacao, id) => PostUtil.editar(transacao, id, dados));

    return reply.send(await PostUtil.buscar(postId));
};

export const descartar = async (request: FastifyRequest, reply: FastifyReply) => {
    const postId = await mudar(request, AcaoAuditoria.EDITAR, PostUtil.descartarAlteracoes);

    return reply.send(await PostUtil.buscar(postId));
};

export const definirPrazo = async (request: FastifyRequest, reply: FastifyReply) => {
    const { revisar_em } = validarRequest(esquemaPrazoRevisao, request.body);
    const postId = await mudar(request, AcaoAuditoria.EDITAR, (transacao, id) =>
        PostUtil.definirPrazo(transacao, id, revisar_em),
    );

    return reply.send(await PostUtil.buscar(postId));
};

export const publicar = async (request: FastifyRequest, reply: FastifyReply) => {
    const postId = await mudar(request, AcaoAuditoria.PUBLICAR, PostUtil.publicar);

    await PublicacaoUtil.solicitar(request.administrador.id);

    return reply.send(await PostUtil.buscar(postId));
};

export const arquivar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { redirecionar_para } = validarRequest(esquemaArquivamentoPost, request.body);
    const postId = await mudar(request, AcaoAuditoria.ARQUIVAR, (transacao, id) =>
        PostUtil.arquivar(transacao, id, redirecionar_para),
    );

    await PublicacaoUtil.solicitar(request.administrador.id);

    return reply.send(await PostUtil.buscar(postId));
};

export const desarquivar = async (request: FastifyRequest, reply: FastifyReply) => {
    const postId = await mudar(request, AcaoAuditoria.DESARQUIVAR, PostUtil.desarquivar);

    return reply.send(await PostUtil.buscar(postId));
};

export const destroy = async (request: FastifyRequest, reply: FastifyReply) => {
    const { post_id } = validarRequest(esquemaParametrosPost, request.params);

    await db.transaction(async (transacao) => {
        const post = await PostUtil.excluir(transacao, post_id);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: AcaoAuditoria.EXCLUIR,
            entidade: EntidadeAuditoria.BLOG_POSTS,
            entidade_id: post_id,
            antes: PostUtil.resumir(post),
            ip: obterIp(request),
        });
    });

    return reply.status(204).send();
};
