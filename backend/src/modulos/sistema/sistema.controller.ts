import {
    AcaoAuditoria,
    EntidadeAuditoria,
    esquemaFiltrosFalhas,
    esquemaFiltrosGateway,
    esquemaFiltrosWebhooks,
} from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import * as FilaUtil from "./fila.util";
import * as GatewayLogUtil from "./gateway-log.util";
import { esquemaParametrosEventoWebhook, esquemaParametrosJob } from "./sistema.schemas";
import * as WebhookUtil from "./webhook.util";

export const listarFilas = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await FilaUtil.resumir());
};

export const listarFalhas = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosFalhas, request.body);

    return reply.send(await FilaUtil.listarFalhas(filtros));
};

export const reprocessarFalha = async (request: FastifyRequest, reply: FastifyReply) => {
    const { fila, job_id } = validarRequest(esquemaParametrosJob, request.params);

    const job = await FilaUtil.reprocessar(fila, job_id);

    await AuditoriaUtil.registrar(db, {
        administrador_id: request.administrador.id,
        acao: AcaoAuditoria.REPROCESSAR,
        entidade: EntidadeAuditoria.JOBS,
        depois: { fila, job_id, nome: job.nome, empresa_id: job.empresa_id },
        ip: obterIp(request),
    });

    return reply.status(204).send();
};

export const listarWebhooks = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosWebhooks, request.body);

    return reply.send(await WebhookUtil.listar(filtros));
};

export const listarGateway = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosGateway, request.body);

    return reply.send(await GatewayLogUtil.listar(filtros));
};

export const reprocessarWebhook = async (request: FastifyRequest, reply: FastifyReply) => {
    const { evento_webhook_id } = validarRequest(esquemaParametrosEventoWebhook, request.params);

    await WebhookUtil.reprocessar(evento_webhook_id);

    await AuditoriaUtil.registrar(db, {
        administrador_id: request.administrador.id,
        acao: AcaoAuditoria.REPROCESSAR,
        entidade: EntidadeAuditoria.EVENTOS_WEBHOOK,
        entidade_id: evento_webhook_id,
        ip: obterIp(request),
    });

    return reply.status(204).send();
};
