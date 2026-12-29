import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

import { provedorSubcontas } from "../../integracoes/pagamentos/subcontas.fabrica";
import { ErroApi } from "../../utils/erros";
import { limitarTentativas, obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import { enfileirarPagamento } from "../assinaturas/assinaturas.jobs";
import * as EventoWebhookUtil from "../assinaturas/evento-webhook.util";
import * as RecebimentoUtil from "../conversas/recebimento.util";
import * as ContaPagamentoUtil from "./conta-pagamento.util";

const MAXIMO_RECUSAS_POR_IP = 60;
const JANELA_RECUSAS_SEGUNDOS = 60 * 60;

const esquemaParametros = z.object({ conta_id: z.uuid("Conta inválida.") });

/** Guarda o aviso da conta de uma empresa e responde logo; o repetido volta para a fila, onde não tem efeito de novo. */
export const receber = async (request: FastifyRequest, reply: FastifyReply) => {
    const { conta_id } = validarRequest(esquemaParametros, request.params);

    if (!provedorSubcontas.webhook.conferir(request.headers, ContaPagamentoUtil.montarTokenAviso(conta_id))) {
        await limitarTentativas(`webhook-subconta:${obterIp(request)}`, MAXIMO_RECUSAS_POR_IP, JANELA_RECUSAS_SEGUNDOS);

        throw new ErroApi(401, "Token inválido.");
    }

    const corpo = RecebimentoUtil.converterJson((request.body as Buffer | undefined) ?? Buffer.alloc(0));
    const aviso = provedorSubcontas.webhook.interpretar(corpo);

    // O aviso de uma conta que já saiu do sistema é aceito e ignorado: recusar faria o provedor insistir.
    if (aviso && (await ContaPagamentoUtil.buscarPorId(conta_id))) {
        const { nome } = provedorSubcontas;

        await enfileirarPagamento(await EventoWebhookUtil.gravar(nome, aviso.evento_id, corpo, conta_id));
    }

    return reply.send({ recebido: true });
};
