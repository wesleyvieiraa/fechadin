import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

import { ErroTelegram } from "../../integracoes/telegram/telegram";
import { ErroApi } from "../../utils/erros";
import { validarRequest } from "../../utils/validacao";
import * as NotificacaoAdminUtil from "./notificacao-admin.util";
import * as TelegramAlertaUtil from "./telegram-alerta.util";

const esquemaParametros = z.object({ notificacao_id: z.uuid("Notificação inválida.") });

/** Traduz a falha do Telegram para o envelope de erro da API. */
const comTelegram = async <Resultado>(acao: () => Promise<Resultado>): Promise<Resultado> => {
    try {
        return await acao();
    } catch (erro) {
        if (erro instanceof ErroTelegram) {
            throw new ErroApi(erro.status, erro.message);
        }

        throw erro;
    }
};

export const list = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await NotificacaoAdminUtil.listar());
};

export const marcarLida = async (request: FastifyRequest, reply: FastifyReply) => {
    const { notificacao_id } = validarRequest(esquemaParametros, request.params);

    return reply.send(await NotificacaoAdminUtil.marcarLida(notificacao_id));
};

export const marcarTodasLidas = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await NotificacaoAdminUtil.marcarTodasLidas());
};

export const getTelegram = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await TelegramAlertaUtil.buscarSituacao(request.administrador.id));
};

export const vincularTelegram = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await comTelegram(() => TelegramAlertaUtil.criarLink(request.administrador.id)));
};

export const confirmarTelegram = async (request: FastifyRequest, reply: FastifyReply) => {
    await comTelegram(() => TelegramAlertaUtil.processarVinculos());

    return reply.send(await TelegramAlertaUtil.buscarSituacao(request.administrador.id));
};

export const testarTelegram = async (request: FastifyRequest, reply: FastifyReply) => {
    await comTelegram(() => TelegramAlertaUtil.enviarTeste(request.administrador.id));

    return reply.status(204).send();
};

export const destroyTelegram = async (request: FastifyRequest, reply: FastifyReply) => {
    await TelegramAlertaUtil.desvincular(request.administrador.id);

    return reply.send(await TelegramAlertaUtil.buscarSituacao(request.administrador.id));
};
