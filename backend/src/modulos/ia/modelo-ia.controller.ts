import { esquemaModeloIa } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import * as IaConfiguracaoUtil from "../../integracoes/ia/ia-configuracao.util";
import { obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import { esquemaParametrosModelo } from "./ia.schemas";
import * as ModeloIaUtil from "./modelo-ia.util";

const ENTIDADE = "ia_modelos";

export const list = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await ModeloIaUtil.listar(db));
};

export const store = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaModeloIa, request.body);

    const modelo = await db.transaction(async (transacao) => {
        const criado = await ModeloIaUtil.criar(transacao, dados);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "criar",
            entidade: ENTIDADE,
            entidade_id: criado.id,
            depois: ModeloIaUtil.resumir(criado),
            ip: obterIp(request),
        });

        return criado;
    });

    return reply.send(modelo);
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { modelo_id } = validarRequest(esquemaParametrosModelo, request.params);
    const dados = validarRequest(esquemaModeloIa, request.body);

    const modelo = await db.transaction(async (transacao) => {
        const { antes, depois } = await ModeloIaUtil.editar(transacao, modelo_id, dados);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "editar",
            entidade: ENTIDADE,
            entidade_id: modelo_id,
            antes: ModeloIaUtil.resumir(antes),
            depois: ModeloIaUtil.resumir(depois),
            ip: obterIp(request),
        });

        return depois;
    });

    await IaConfiguracaoUtil.limparCache();

    return reply.send(modelo);
};
