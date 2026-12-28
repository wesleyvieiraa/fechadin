import { NomeProvedorIa, TarefaIa } from "@fechadin/shared";
import { and, eq, lt } from "drizzle-orm";

import { PROMPTS_IA } from "../../integracoes/ia/ia.prompts";
import { db } from "../conexao";
import { iaModelos, iaPrompts, iaTarefas, type PrecosIa } from "../schema";

type Modelo = { provedor: NomeProvedorIa; modelo: string; precos: PrecosIa };

const { ANTHROPIC, OPENAI } = NomeProvedorIa;

const HAIKU = "claude-haiku-5-5";
const SONNET = "claude-sonnet-5-5";
const LUNA = "gpt-6-luna";
const TRANSCRICAO = "gpt-transcribe";
const TRANSCRICAO_RESERVA = "whisper-1";
const EMBEDDING = "text-embedding-3-small";

const PRECOS_ZERO: PrecosIa = { entrada: 0, saida: 0, cache: 0, escrita_cache: 0, minuto: 0 };

const MODELOS: Modelo[] = [
    {
        provedor: ANTHROPIC,
        modelo: HAIKU,
        precos: { ...PRECOS_ZERO, entrada: 0.1, saida: 0.5, cache: 0.01, escrita_cache: 0.125 },
    },
    {
        provedor: ANTHROPIC,
        modelo: SONNET,
        precos: { ...PRECOS_ZERO, entrada: 2, saida: 10, cache: 0.1, escrita_cache: 2.5 },
    },
    {
        provedor: OPENAI,
        modelo: LUNA,
        precos: { ...PRECOS_ZERO, entrada: 0.1, saida: 0.5, cache: 0.01, escrita_cache: 0.125 },
    },
    { provedor: OPENAI, modelo: TRANSCRICAO, precos: { ...PRECOS_ZERO, minuto: 0.0045 } },
    { provedor: OPENAI, modelo: TRANSCRICAO_RESERVA, precos: { ...PRECOS_ZERO, minuto: 0.006 } },
    { provedor: OPENAI, modelo: EMBEDDING, precos: { ...PRECOS_ZERO, entrada: 0.02 } },
];

const TAREFAS: Record<TarefaIa, { modelos: string[]; maximo_tokens: number; tempo_limite_ms: number }> = {
    [TarefaIa.CORRECAO_TEXTO]: { modelos: [HAIKU, LUNA], maximo_tokens: 2_000, tempo_limite_ms: 8_000 },
    [TarefaIa.TRANSCRICAO]: {
        modelos: [TRANSCRICAO, TRANSCRICAO_RESERVA],
        maximo_tokens: 0,
        tempo_limite_ms: 60_000,
    },
    [TarefaIa.CLASSIFICACAO_IMAGEM]: { modelos: [HAIKU, LUNA], maximo_tokens: 4_000, tempo_limite_ms: 30_000 },
    [TarefaIa.EXTRACAO_ORCAMENTO]: {
        modelos: [LUNA, SONNET],
        maximo_tokens: 16_000,
        tempo_limite_ms: 60_000,
    },
    [TarefaIa.EDICAO_ORCAMENTO]: { modelos: [LUNA, SONNET], maximo_tokens: 8_000, tempo_limite_ms: 40_000 },
    [TarefaIa.EMBEDDING]: { modelos: [EMBEDDING], maximo_tokens: 0, tempo_limite_ms: 15_000 },
    [TarefaIa.CORRESPONDENCIA_CATALOGO]: {
        modelos: [LUNA, HAIKU, SONNET],
        maximo_tokens: 4_000,
        tempo_limite_ms: 20_000,
    },
    [TarefaIa.RESPOSTA_CATALOGO]: { modelos: [LUNA, SONNET], maximo_tokens: 2_000, tempo_limite_ms: 20_000 },
    [TarefaIa.IMPORTACAO_CATALOGO]: { modelos: [LUNA, SONNET], maximo_tokens: 16_000, tempo_limite_ms: 60_000 },
    [TarefaIa.REDACAO_POST]: { modelos: [SONNET, LUNA], maximo_tokens: 16_000, tempo_limite_ms: 180_000 },
    [TarefaIa.REVISAO_POST]: { modelos: [SONNET, LUNA], maximo_tokens: 16_000, tempo_limite_ms: 180_000 },
};

/** Cria o que falta e publica as versões novas dos prompts, sem desfazer modelos e limites já alterados. */
export const semearIa = async () => {
    await db.insert(iaModelos).values(MODELOS).onConflictDoNothing();

    const cadastrados = await db.select({ id: iaModelos.id, modelo: iaModelos.modelo }).from(iaModelos);
    const buscarId = (modelo: string | undefined) => cadastrados.find((cadastrado) => cadastrado.modelo === modelo)?.id;

    for (const tarefa of Object.values(TarefaIa)) {
        const { versao, texto } = PROMPTS_IA[tarefa];
        const { modelos, ...limites } = TAREFAS[tarefa];

        const [existente] = await db
            .select({ texto: iaPrompts.texto })
            .from(iaPrompts)
            .where(and(eq(iaPrompts.tarefa, tarefa), eq(iaPrompts.versao, versao)));

        if (existente && existente.texto !== texto) {
            console.warn(
                `Prompt de ${tarefa}: a versão ${versao} já existe com outro texto (criada no admin?). Use em ia.prompts.ts uma versão maior que a última do banco.`,
            );
        }

        await db.insert(iaPrompts).values({ tarefa, versao, texto }).onConflictDoNothing();
        await db
            .insert(iaTarefas)
            .values({
                ...limites,
                tarefa,
                prompt_versao: versao,
                modelo_primario_id: buscarId(modelos[0])!,
                modelo_fallback_1_id: buscarId(modelos[1]),
                modelo_fallback_2_id: buscarId(modelos[2]),
            })
            .onConflictDoNothing();
        await db
            .update(iaTarefas)
            .set({ prompt_versao: versao })
            .where(and(eq(iaTarefas.tarefa, tarefa), lt(iaTarefas.prompt_versao, versao)));
    }
};
