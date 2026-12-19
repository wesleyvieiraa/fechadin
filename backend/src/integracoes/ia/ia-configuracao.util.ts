import { type NomeProvedorIa, TarefaIa } from "@fechadin/shared";
import { and, eq, inArray } from "drizzle-orm";

import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import { iaModelos, iaPrompts, iaTarefas, type PrecosIa } from "../../db/schema";

const VALIDADE_CACHE_SEGUNDOS = 60;

export type ModeloIa = { provedor: NomeProvedorIa; modelo: string; precos: PrecosIa };

export type ConfiguracaoTarefa = {
    /** Modelos ativos, na ordem em que são tentados. */
    modelos: ModeloIa[];
    maximo_tokens: number;
    tempo_limite_ms: number;
    prompt_versao: number;
    instrucoes: string;
};

const montarChave = (tarefa: TarefaIa) => `ia:configuracao:${tarefa}`;

const buscarNoBanco = async (tarefa: TarefaIa): Promise<ConfiguracaoTarefa> => {
    const [registro] = await db
        .select({ tarefa: iaTarefas, instrucoes: iaPrompts.texto })
        .from(iaTarefas)
        .innerJoin(
            iaPrompts,
            and(eq(iaPrompts.tarefa, iaTarefas.tarefa), eq(iaPrompts.versao, iaTarefas.prompt_versao)),
        )
        .where(eq(iaTarefas.tarefa, tarefa));

    if (!registro) {
        throw new Error(`Tarefa de IA sem configuração: ${tarefa}. Rode o db:seed.`);
    }

    const { modelo_primario_id, modelo_fallback_1_id, modelo_fallback_2_id, ...configuracao } = registro.tarefa;
    const ids = [modelo_primario_id, modelo_fallback_1_id, modelo_fallback_2_id].filter((id) => id !== null);
    const modelos = await db
        .select()
        .from(iaModelos)
        .where(and(inArray(iaModelos.id, ids), eq(iaModelos.ativo, true)));

    return {
        modelos: modelos
            .sort((primeiro, segundo) => ids.indexOf(primeiro.id) - ids.indexOf(segundo.id))
            .map(({ provedor, modelo, precos }) => ({ provedor, modelo, precos })),
        maximo_tokens: configuracao.maximo_tokens,
        tempo_limite_ms: configuracao.tempo_limite_ms,
        prompt_versao: configuracao.prompt_versao,
        instrucoes: registro.instrucoes,
    };
};

/** Configuração da tarefa, guardada no Redis por 60 s. Lança erro quando o seed não rodou. */
export const buscar = async (tarefa: TarefaIa): Promise<ConfiguracaoTarefa> => {
    const guardada = await redis.get(montarChave(tarefa));

    if (guardada) {
        return JSON.parse(guardada) as ConfiguracaoTarefa;
    }

    const configuracao = await buscarNoBanco(tarefa);

    await redis.set(montarChave(tarefa), JSON.stringify(configuracao), "EX", VALIDADE_CACHE_SEGUNDOS);

    return configuracao;
};

/** Apaga a configuração guardada de todas as tarefas; a próxima execução lê o banco. */
export const limparCache = async () => {
    await redis.del(...Object.values(TarefaIa).map(montarChave));
};
