import { AcaoAuditoria, EntidadeAuditoria, TipoSugestaoPost } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import { esquemaParametrosSugestao } from "./blog.schemas";
import * as PostUtil from "./post.util";
import * as PublicacaoUtil from "./publicacao.util";
import * as SugestaoUtil from "./sugestao.util";

export const list = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await SugestaoUtil.listarPendentes());
};

const obterAcao = (tipo: TipoSugestaoPost, posicao: number) => {
    if (tipo === TipoSugestaoPost.ARQUIVAR || (tipo === TipoSugestaoPost.JUNTAR && posicao === 1)) {
        return AcaoAuditoria.ARQUIVAR;
    }

    return tipo === TipoSugestaoPost.JUNTAR ? AcaoAuditoria.PUBLICAR : AcaoAuditoria.EDITAR;
};

/** Devolve as sugestões que continuam pendentes. */
export const aceitar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { sugestao_id } = validarRequest(esquemaParametrosSugestao, request.params);

    const publicarSite = await db.transaction(async (transacao) => {
        const { mudancas, publicar_site, tipo } = await SugestaoUtil.aceitar(transacao, sugestao_id);

        for (const [posicao, { antes, depois }] of mudancas.entries()) {
            await AuditoriaUtil.registrar(transacao, {
                administrador_id: request.administrador.id,
                acao: obterAcao(tipo, posicao),
                entidade: EntidadeAuditoria.BLOG_POSTS,
                entidade_id: depois.id,
                antes: PostUtil.resumir(antes),
                depois: { ...PostUtil.resumir(depois), sugestao_ia: tipo },
                ip: obterIp(request),
            });
        }

        return publicar_site;
    });

    if (publicarSite) {
        await PublicacaoUtil.solicitar(request.administrador.id);
    }

    return reply.send(await SugestaoUtil.listarPendentes());
};

export const recusar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { sugestao_id } = validarRequest(esquemaParametrosSugestao, request.params);

    await db.transaction(async (transacao) => {
        const { antes, depois } = await SugestaoUtil.recusar(transacao, sugestao_id);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: AcaoAuditoria.RECUSAR,
            entidade: EntidadeAuditoria.BLOG_POSTS,
            entidade_id: depois.id,
            antes: PostUtil.resumir(antes),
            depois: PostUtil.resumir(depois),
            ip: obterIp(request),
        });
    });

    return reply.send(await SugestaoUtil.listarPendentes());
};
