import { AcaoAuditoria, EntidadeAuditoria, type ResumoBlog } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { blogPosts } from "../../db/schema";
import { provedorPublicacaoSite } from "../../integracoes/publicacao-site/publicacao-site.fabrica";
import { provedorBusca } from "../../integracoes/search-console/search-console.fabrica";
import { obterIp } from "../../utils/requisicao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import * as BuscaUtil from "./busca.util";
import * as PostUtil from "./post.util";
import * as PublicacaoUtil from "./publicacao.util";
import * as SugestaoUtil from "./sugestao.util";
import * as TemaUtil from "./tema.util";

export const resumo = async (_request: FastifyRequest, reply: FastifyReply) => {
    const [ultimaPublicacao, postsAtrasados, sugestoesPendentes, temasPendentes] = await Promise.all([
        PublicacaoUtil.buscarUltima(),
        db.$count(blogPosts, PostUtil.condicaoAtrasado()),
        SugestaoUtil.contarPendentes(),
        TemaUtil.contar(),
    ]);
    const resposta: ResumoBlog = {
        publicacao_configurada: provedorPublicacaoSite.configurado(),
        busca_configurada: provedorBusca.configurado(),
        ultima_publicacao: ultimaPublicacao,
        posts_atrasados: postsAtrasados,
        sugestoes_pendentes: sugestoesPendentes,
        temas_pendentes: temasPendentes,
    };

    return reply.send(resposta);
};

export const listarBuscas = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await BuscaUtil.listarTermos());
};

/** Publica o site de novo com o que já está aprovado, por exemplo depois de uma falha. */
export const publicarSite = async (request: FastifyRequest, reply: FastifyReply) => {
    await PublicacaoUtil.solicitarObrigatoria(request.administrador.id);
    await AuditoriaUtil.registrar(db, {
        administrador_id: request.administrador.id,
        acao: AcaoAuditoria.PUBLICAR,
        entidade: EntidadeAuditoria.BLOG_POSTS,
        depois: { nome: "Site inteiro" },
        ip: obterIp(request),
    });

    return reply.send(await PublicacaoUtil.buscarUltima());
};

/** Conteúdo do build da landing. */
export const listarPublicados = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await PostUtil.listarPublicados());
};
