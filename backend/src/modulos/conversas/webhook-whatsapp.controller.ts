import type { FastifyReply, FastifyRequest } from "fastify";

import { canalMensagem } from "../../integracoes/whatsapp/whatsapp.fabrica";
import { ErroApi } from "../../utils/erros";
import * as ConversasJobs from "./conversas.jobs";
import * as RecebimentoUtil from "./recebimento.util";

/** Devolve o desafio que ativa o webhook no provedor. */
export const confirmar = async (request: FastifyRequest, reply: FastifyReply) => {
    const desafio = canalMensagem.webhook.confirmar(request.query as Record<string, unknown>);

    if (desafio === null) {
        throw new ErroApi(403, "Verificação recusada.");
    }

    return reply.type("text/plain").send(desafio);
};

/** Grava as mensagens e responde logo; o resto acontece nas filas. */
export const receber = async (request: FastifyRequest, reply: FastifyReply) => {
    const corpo = request.body as Buffer | undefined;

    if (!corpo || !canalMensagem.webhook.conferir(corpo, request.headers)) {
        throw new ErroApi(401, "Assinatura inválida.");
    }

    for (const mensagem of canalMensagem.webhook.interpretar(RecebimentoUtil.converterJson(corpo))) {
        const recebida = await RecebimentoUtil.receber(mensagem);

        if (recebida) {
            await ConversasJobs.enfileirarRecebida(recebida);
        }
    }

    return reply.send({ recebido: true });
};
