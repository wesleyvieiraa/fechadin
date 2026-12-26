import {
    AcaoAuditoria,
    EntidadeAuditoria,
    esquemaFiltrosAtendimentosAdmin,
    esquemaRespostaAtendimento,
    esquemaStatusAtendimento,
} from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import * as TempoRealUtil from "../../tempo-real/tempo-real.util";
import { obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import * as AtendimentoAdminUtil from "./atendimento-admin.util";
import { enfileirarAvisoResposta } from "./atendimentos.jobs";
import { esquemaParametrosAtendimento } from "./atendimentos.schemas";

export const list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosAtendimentosAdmin, request.body);

    return reply.send(await AtendimentoAdminUtil.listar(filtros));
};

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    const { atendimento_id } = validarRequest(esquemaParametrosAtendimento, request.params);

    return reply.send(await AtendimentoAdminUtil.buscar(atendimento_id));
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { atendimento_id } = validarRequest(esquemaParametrosAtendimento, request.params);
    const { status } = validarRequest(esquemaStatusAtendimento, request.body);

    const anterior = await db.transaction(async (transacao) => {
        const registro = await AtendimentoAdminUtil.mudarStatus(transacao, atendimento_id, status);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: AcaoAuditoria.EDITAR,
            entidade: EntidadeAuditoria.ATENDIMENTOS,
            entidade_id: atendimento_id,
            antes: { status: registro.status },
            depois: { status },
            ip: obterIp(request),
        });

        return registro;
    });

    TempoRealUtil.emitirParaEmpresa(anterior.empresa_id, "atendimento.atualizado", { atendimento_id });
    TempoRealUtil.emitirParaAdmin("atendimento.atualizado", { atendimento_id });

    return reply.send(await AtendimentoAdminUtil.buscar(atendimento_id));
};

/** Grava a resposta e, depois do commit, avisa a plataforma e manda o e-mail. */
export const responder = async (request: FastifyRequest, reply: FastifyReply) => {
    const { atendimento_id } = validarRequest(esquemaParametrosAtendimento, request.params);
    const { mensagem } = validarRequest(esquemaRespostaAtendimento, request.body);
    const { id: administradorId } = request.administrador;

    const resposta = await db.transaction(async (transacao) => {
        const criada = await AtendimentoAdminUtil.responder(transacao, atendimento_id, administradorId, mensagem);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: administradorId,
            acao: AcaoAuditoria.RESPONDER,
            entidade: EntidadeAuditoria.ATENDIMENTOS,
            entidade_id: atendimento_id,
            ip: obterIp(request),
        });

        return criada;
    });

    TempoRealUtil.emitirParaEmpresa(resposta.empresa_id, "atendimento.atualizado", { atendimento_id });
    TempoRealUtil.emitirParaAdmin("atendimento.atualizado", { atendimento_id });
    await enfileirarAvisoResposta(resposta);

    return reply.send(await AtendimentoAdminUtil.buscar(atendimento_id));
};
