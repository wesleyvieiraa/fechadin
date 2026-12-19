import { esquemaPromptIa, esquemaTarefaIa } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import * as IaConfiguracaoUtil from "../../integracoes/ia/ia-configuracao.util";
import { obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import { esquemaParametrosPrompt, esquemaParametrosTarefa } from "./ia.schemas";
import * as PromptIaUtil from "./prompt-ia.util";
import * as TarefaIaUtil from "./tarefa-ia.util";

export const list = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await TarefaIaUtil.listar(db));
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { tarefa } = validarRequest(esquemaParametrosTarefa, request.params);
    const dados = validarRequest(esquemaTarefaIa, request.body);

    const configuracao = await db.transaction(async (transacao) => {
        const { antes, depois } = await TarefaIaUtil.editar(transacao, tarefa, dados);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "editar",
            entidade: "ia_tarefas",
            antes: TarefaIaUtil.resumir(antes),
            depois: TarefaIaUtil.resumir(depois),
            ip: obterIp(request),
        });

        return depois;
    });

    await IaConfiguracaoUtil.limparCache();

    return reply.send(configuracao);
};

export const listPrompts = async (request: FastifyRequest, reply: FastifyReply) => {
    const { tarefa } = validarRequest(esquemaParametrosTarefa, request.params);

    return reply.send(await PromptIaUtil.listar(db, tarefa));
};

export const storePrompt = async (request: FastifyRequest, reply: FastifyReply) => {
    const { tarefa } = validarRequest(esquemaParametrosTarefa, request.params);
    const { texto } = validarRequest(esquemaPromptIa, request.body);

    await db.transaction(async (transacao) => {
        const prompt = await PromptIaUtil.criar(transacao, tarefa, texto);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "criar",
            entidade: "ia_prompts",
            entidade_id: prompt.id,
            depois: { tarefa, versao: prompt.versao, texto },
            ip: obterIp(request),
        });
    });

    return reply.send(await PromptIaUtil.listar(db, tarefa));
};

export const ativarPrompt = async (request: FastifyRequest, reply: FastifyReply) => {
    const { tarefa, versao } = validarRequest(esquemaParametrosPrompt, request.params);

    await db.transaction(async (transacao) => {
        const { prompt_id, antes, depois } = await TarefaIaUtil.ativarPrompt(transacao, tarefa, versao);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: request.administrador.id,
            acao: "ativar",
            entidade: "ia_prompts",
            entidade_id: prompt_id,
            antes: { tarefa, prompt_versao: antes.prompt_versao },
            depois: { tarefa, prompt_versao: depois.prompt_versao },
            ip: obterIp(request),
        });
    });

    await IaConfiguracaoUtil.limparCache();

    return reply.send(await PromptIaUtil.listar(db, tarefa));
};
