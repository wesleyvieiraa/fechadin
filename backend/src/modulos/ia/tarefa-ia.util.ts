import { type DadosTarefaIa, NomeProvedorIa, TarefaIa, type TarefaIaConfigurada } from "@fechadin/shared";
import { and, eq, inArray } from "drizzle-orm";

import type { Db, Transacao } from "../../db/conexao";
import { iaModelos, iaPrompts, iaTarefas } from "../../db/schema";
import { ErroApi } from "../../utils/erros";

const MINIMO_TOKENS_RESPOSTA = 256;
const ORDEM_TAREFAS = Object.values(TarefaIa);

/** Não escrevem resposta: o limite de tokens não se aplica. */
const TAREFAS_SEM_TEXTO: TarefaIa[] = [TarefaIa.TRANSCRICAO, TarefaIa.EMBEDDING];

const montar = ({ criado_em: _, atualizado_em, ...tarefa }: typeof iaTarefas.$inferSelect): TarefaIaConfigurada => ({
    ...tarefa,
    atualizado_em: atualizado_em.toISOString(),
});

/** Tarefas na ordem do enum. */
export const listar = async (transacao: Db | Transacao): Promise<TarefaIaConfigurada[]> => {
    const tarefas = await transacao.select().from(iaTarefas);

    return tarefas
        .sort((primeira, segunda) => ORDEM_TAREFAS.indexOf(primeira.tarefa) - ORDEM_TAREFAS.indexOf(segunda.tarefa))
        .map(montar);
};

/** Lança `ErroApi` 404 quando a tarefa ainda não foi configurada pelo seed. */
export const buscar = async (transacao: Db | Transacao, tarefa: TarefaIa): Promise<TarefaIaConfigurada> => {
    const [registro] = await transacao.select().from(iaTarefas).where(eq(iaTarefas.tarefa, tarefa));

    if (!registro) {
        throw new ErroApi(404, "Tarefa sem configuração. Rode o db:seed.");
    }

    return montar(registro);
};

/** Trava a linha da tarefa até o fim da transação; lança `ErroApi` 404 quando ela não existe. */
export const travar = async (transacao: Transacao, tarefa: TarefaIa) => {
    await transacao
        .select({ tarefa: iaTarefas.tarefa })
        .from(iaTarefas)
        .where(eq(iaTarefas.tarefa, tarefa))
        .for("update");

    return buscar(transacao, tarefa);
};

const garantirCadeiaValida = async (transacao: Transacao, tarefa: TarefaIa, dados: DadosTarefaIa) => {
    const ids = [dados.modelo_primario_id, dados.modelo_fallback_1_id, dados.modelo_fallback_2_id].filter(
        (modeloId) => modeloId !== null,
    );
    const modelos = await transacao.select().from(iaModelos).where(inArray(iaModelos.id, ids));

    if (modelos.length !== ids.length) {
        throw new ErroApi(422, "Um dos modelos escolhidos não existe mais. Atualize a página.");
    }

    if (!modelos.some((modelo) => modelo.ativo)) {
        throw new ErroApi(422, "Escolha pelo menos um modelo ativo na cadeia.");
    }

    if (tarefa === TarefaIa.TRANSCRICAO && modelos.some((modelo) => modelo.provedor !== NomeProvedorIa.OPENAI)) {
        throw new ErroApi(422, "Só a OpenAI transcreve áudio: escolha modelos da OpenAI.");
    }

    if (tarefa === TarefaIa.EMBEDDING && modelos.some((modelo) => modelo.provedor !== NomeProvedorIa.OPENAI)) {
        throw new ErroApi(422, "Só a OpenAI gera embeddings: escolha modelos da OpenAI.");
    }

    if (!TAREFAS_SEM_TEXTO.includes(tarefa) && dados.maximo_tokens < MINIMO_TOKENS_RESPOSTA) {
        throw new ErroApi(422, `Use pelo menos ${MINIMO_TOKENS_RESPOSTA} tokens na resposta.`);
    }
};

/** Dados da tarefa gravados na auditoria. */
export const resumir = ({ atualizado_em: _, ...tarefa }: TarefaIaConfigurada) => tarefa;

export const editar = async (transacao: Transacao, tarefa: TarefaIa, dados: DadosTarefaIa) => {
    const antes = await travar(transacao, tarefa);

    await garantirCadeiaValida(transacao, tarefa, dados);
    await transacao
        .update(iaTarefas)
        .set({ ...dados, maximo_tokens: TAREFAS_SEM_TEXTO.includes(tarefa) ? 0 : dados.maximo_tokens })
        .where(eq(iaTarefas.tarefa, tarefa));

    return { antes, depois: await buscar(transacao, tarefa) };
};

/** Põe a versão em uso; lança `ErroApi` 404 quando ela não existe e 422 quando já está em uso. */
export const ativarPrompt = async (transacao: Transacao, tarefa: TarefaIa, versao: number) => {
    const antes = await travar(transacao, tarefa);
    const [prompt] = await transacao
        .select({ id: iaPrompts.id })
        .from(iaPrompts)
        .where(and(eq(iaPrompts.tarefa, tarefa), eq(iaPrompts.versao, versao)));

    if (!prompt) {
        throw new ErroApi(404, "Versão do prompt não encontrada.");
    }

    if (antes.prompt_versao === versao) {
        throw new ErroApi(422, `A versão ${versao} já está em uso.`);
    }

    await transacao.update(iaTarefas).set({ prompt_versao: versao }).where(eq(iaTarefas.tarefa, tarefa));

    return { prompt_id: prompt.id, antes, depois: await buscar(transacao, tarefa) };
};
