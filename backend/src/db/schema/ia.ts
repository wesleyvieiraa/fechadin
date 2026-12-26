import { NomeProvedorIa, StatusUsoIa, TarefaIa } from "@fechadin/shared";
import {
    boolean,
    date,
    index,
    integer,
    jsonb,
    numeric,
    pgEnum,
    pgTable,
    text,
    uniqueIndex,
    uuid,
} from "drizzle-orm/pg-core";

import { colunaId, colunasTempo } from "./comum";
import { empresas } from "./contas";
import { orcamentos } from "./orcamentos";

export const provedorIaEnum = pgEnum("provedor_ia", NomeProvedorIa);
export const tarefaIaEnum = pgEnum("tarefa_ia", TarefaIa);
export const statusUsoIaEnum = pgEnum("status_uso_ia", StatusUsoIa);

/** Em US$: por 1 milhão de tokens e, na transcrição, por minuto de áudio. */
export type PrecosIa = {
    entrada: number;
    saida: number;
    cache: number;
    escrita_cache: number;
    minuto: number;
};

export const iaModelos = pgTable(
    "ia_modelos",
    {
        id: colunaId(),
        provedor: provedorIaEnum().notNull(),
        /** Id do modelo na API do provedor. */
        modelo: text().notNull(),
        ativo: boolean().notNull().default(true),
        precos: jsonb().$type<PrecosIa>().notNull(),
        ...colunasTempo,
    },
    (tabela) => [uniqueIndex("ia_modelos_provedor_modelo_unique").on(tabela.provedor, tabela.modelo)],
);

/** Uma linha por tarefa, com a cadeia de modelos na ordem em que são tentados. */
export const iaTarefas = pgTable("ia_tarefas", {
    tarefa: tarefaIaEnum().primaryKey(),
    modelo_primario_id: uuid()
        .notNull()
        .references(() => iaModelos.id, { onDelete: "restrict" }),
    modelo_fallback_1_id: uuid().references(() => iaModelos.id, { onDelete: "restrict" }),
    modelo_fallback_2_id: uuid().references(() => iaModelos.id, { onDelete: "restrict" }),
    maximo_tokens: integer().notNull(),
    tempo_limite_ms: integer().notNull(),
    /** Versão de `ia_prompts` em uso. */
    prompt_versao: integer().notNull(),
    ...colunasTempo,
});

/** Só inserção: mudar o texto é criar outra versão. */
export const iaPrompts = pgTable(
    "ia_prompts",
    {
        id: colunaId(),
        tarefa: tarefaIaEnum().notNull(),
        versao: integer().notNull(),
        texto: text().notNull(),
        ...colunasTempo,
    },
    (tabela) => [uniqueIndex("ia_prompts_tarefa_versao_unique").on(tabela.tarefa, tabela.versao)],
);

/** Só inserção: uma linha por tentativa, sem o conteúdo enviado nem o recebido. */
export const iaUsos = pgTable(
    "ia_usos",
    {
        id: colunaId(),
        /** Vazio no uso interno (blog) e quando a conta é excluída. */
        empresa_id: uuid().references(() => empresas.id, { onDelete: "set null" }),
        orcamento_id: uuid().references(() => orcamentos.id, { onDelete: "set null" }),
        tarefa: tarefaIaEnum().notNull(),
        provedor: provedorIaEnum().notNull(),
        modelo: text().notNull(),
        prompt_versao: integer().notNull(),
        /** Posição na execução, a partir de 1, contando todos os modelos. */
        tentativa: integer().notNull(),
        status: statusUsoIaEnum().notNull(),
        /** Tokens fora do cache; os do cache ficam nas colunas próprias. */
        tokens_entrada: integer().notNull(),
        tokens_saida: integer().notNull(),
        tokens_cache: integer().notNull(),
        tokens_escrita_cache: integer().notNull(),
        segundos_audio: numeric({ precision: 10, scale: 2, mode: "number" }).notNull(),
        preco_snapshot: jsonb().$type<PrecosIa>().notNull(),
        custo_usd: numeric({ precision: 14, scale: 8, mode: "number" }).notNull(),
        /** Vazios enquanto nenhuma cotação foi sincronizada. */
        cotacao_usd_brl: numeric({ precision: 10, scale: 5, mode: "number" }),
        cotacao_dia: date(),
        fator_cambio: numeric({ precision: 6, scale: 4, mode: "number" }).notNull(),
        custo_brl: numeric({ precision: 14, scale: 6, mode: "number" }),
        latencia_ms: integer().notNull(),
        provedor_requisicao_id: text(),
        codigo_erro: text(),
        ...colunasTempo,
    },
    (tabela) => [
        index("ia_usos_empresa_index").on(tabela.empresa_id, tabela.criado_em),
        index("ia_usos_orcamento_index").on(tabela.orcamento_id),
        index("ia_usos_criado_em_index").on(tabela.criado_em),
    ],
);

/** PTAX de venda do dólar, uma por dia útil. */
export const cotacoesCambio = pgTable("cotacoes_cambio", {
    dia: date().primaryKey(),
    venda: numeric({ precision: 10, scale: 5, mode: "number" }).notNull(),
    ...colunasTempo,
});
