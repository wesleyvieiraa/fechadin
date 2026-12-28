import { OperacaoGateway } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { provedorPagamento } from "../../integracoes/pagamentos/pagamentos.fabrica";
import * as RegistroGatewayUtil from "../../integracoes/pagamentos/registro-gateway.util";
import { ErroApi } from "../../utils/erros";
import { limitarTentativas, obterIp } from "../../utils/requisicao";
import * as RecebimentoUtil from "../conversas/recebimento.util";
import { enfileirarPagamento } from "./assinaturas.jobs";
import * as EventoWebhookUtil from "./evento-webhook.util";

const MAXIMO_RECUSAS_POR_IP = 60;
const JANELA_RECUSAS_SEGUNDOS = 60 * 60;

const registrarDescarte = (request: FastifyRequest, status: number, erro: string, recebido: unknown = null) => {
    RegistroGatewayUtil.registrar({
        provedor: provedorPagamento.nome,
        operacao: OperacaoGateway.RECEBER_AVISO,
        provedor_cobranca_id: null,
        metodo: request.method,
        caminho: request.url.split("?")[0]!,
        status_http: status,
        duracao_ms: null,
        erro,
        enviado: null,
        recebido,
    });
};

/**
 * Guarda o aviso e responde logo; o repetido volta para a fila, onde não tem efeito de novo. O descartado fica no
 * registro do gateway: o de token errado sem o conteúdo e com limite por IP, porque qualquer um pode mandar.
 */
export const receber = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!provedorPagamento.webhook.conferir(request.headers)) {
        await limitarTentativas(
            `webhook-pagamento:${obterIp(request)}`,
            MAXIMO_RECUSAS_POR_IP,
            JANELA_RECUSAS_SEGUNDOS,
        );
        registrarDescarte(request, 401, "token_invalido");

        throw new ErroApi(401, "Token inválido.");
    }

    const corpo = RecebimentoUtil.converterJson((request.body as Buffer | undefined) ?? Buffer.alloc(0));
    const evento = provedorPagamento.webhook.interpretar(corpo);

    if (evento) {
        await enfileirarPagamento(await EventoWebhookUtil.gravar(provedorPagamento.nome, evento.evento_id, corpo));
    } else {
        registrarDescarte(request, 200, "aviso_nao_tratado", corpo);
    }

    return reply.send({ recebido: true });
};
