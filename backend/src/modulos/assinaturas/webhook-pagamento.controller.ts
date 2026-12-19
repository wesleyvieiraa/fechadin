import type { FastifyReply, FastifyRequest } from "fastify";

import { provedorPagamento } from "../../integracoes/pagamentos/pagamentos.fabrica";
import { ErroApi } from "../../utils/erros";
import * as RecebimentoUtil from "../conversas/recebimento.util";
import { enfileirarPagamento } from "./assinaturas.jobs";
import * as EventoWebhookUtil from "./evento-webhook.util";

/** Guarda o aviso e responde logo; o repetido volta para a fila, onde não tem efeito de novo. */
export const receber = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!provedorPagamento.webhook.conferir(request.headers)) {
        throw new ErroApi(401, "Token inválido.");
    }

    const corpo = RecebimentoUtil.converterJson((request.body as Buffer | undefined) ?? Buffer.alloc(0));
    const evento = provedorPagamento.webhook.interpretar(corpo);

    if (evento) {
        await enfileirarPagamento(await EventoWebhookUtil.gravar(provedorPagamento.nome, evento.evento_id, corpo));
    }

    return reply.send({ recebido: true });
};
