import { esquemaAtendimento, esquemaFiltrosAtendimentos, esquemaMensagemAtendimento } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import * as TempoRealUtil from "../../tempo-real/tempo-real.util";
import { limitarTentativas } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AtendimentoUtil from "./atendimento.util";
import { enfileirarAlerta } from "./atendimentos.jobs";
import { esquemaParametrosAtendimento } from "./atendimentos.schemas";

const JANELA_SEGUNDOS = 15 * 60;
const MAXIMO_MENSAGENS = 20;

export const list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosAtendimentos, request.body);

    return reply.send(await AtendimentoUtil.listar(request.usuario.empresa_id, filtros));
};

export const getResumo = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await AtendimentoUtil.contarNaoLidos(request.usuario.empresa_id));
};

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    const { atendimento_id } = validarRequest(esquemaParametrosAtendimento, request.params);

    return reply.send(await AtendimentoUtil.buscar(request.usuario.empresa_id, atendimento_id));
};

export const store = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaAtendimento, request.body);
    const { empresa_id } = request.usuario;

    await limitarTentativas(`atendimento:empresa:${empresa_id}`, MAXIMO_MENSAGENS, JANELA_SEGUNDOS);

    const { atendimento_id, mensagem_id } = await AtendimentoUtil.abrir(request.usuario, dados);

    TempoRealUtil.emitirParaAdmin("atendimento.atualizado", { atendimento_id });
    await enfileirarAlerta({ empresa_id, mensagem_id });

    return reply.send(await AtendimentoUtil.buscar(empresa_id, atendimento_id));
};

export const responder = async (request: FastifyRequest, reply: FastifyReply) => {
    const { atendimento_id } = validarRequest(esquemaParametrosAtendimento, request.params);
    const dados = validarRequest(esquemaMensagemAtendimento, request.body);
    const { empresa_id } = request.usuario;

    await limitarTentativas(`atendimento:empresa:${empresa_id}`, MAXIMO_MENSAGENS, JANELA_SEGUNDOS);

    const mensagemId = await AtendimentoUtil.responder(request.usuario, atendimento_id, dados);

    TempoRealUtil.emitirParaAdmin("atendimento.atualizado", { atendimento_id });
    await enfileirarAlerta({ empresa_id, mensagem_id: mensagemId });

    return reply.send(await AtendimentoUtil.buscar(empresa_id, atendimento_id));
};

export const marcarLido = async (request: FastifyRequest, reply: FastifyReply) => {
    const { atendimento_id } = validarRequest(esquemaParametrosAtendimento, request.params);

    await AtendimentoUtil.marcarLido(request.usuario.empresa_id, atendimento_id);

    return reply.status(204).send();
};
