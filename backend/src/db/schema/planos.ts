import { ChaveFuncionalidade, LimiteFuncionalidade } from "@fechadin/shared";
import { sql } from "drizzle-orm";
import {
    bigint,
    boolean,
    index,
    integer,
    pgEnum,
    pgTable,
    primaryKey,
    text,
    timestamp,
    uniqueIndex,
    uuid,
} from "drizzle-orm/pg-core";

import { colunaId, colunasTempo } from "./comum";
import { empresas } from "./contas";

export const chaveFuncionalidadeEnum = pgEnum("chave_funcionalidade", {
    ...ChaveFuncionalidade,
    ...LimiteFuncionalidade,
});

export const funcionalidades = pgTable(
    "funcionalidades",
    {
        id: colunaId(),
        chave: chaveFuncionalidadeEnum().notNull(),
        nome: text().notNull(),
        ...colunasTempo,
    },
    (tabela) => [uniqueIndex("funcionalidades_chave_unique").on(tabela.chave)],
);

export const planos = pgTable(
    "planos",
    {
        id: colunaId(),
        nome: text().notNull(),
        arquivado_em: timestamp({ withTimezone: true }),
        mais_vendido: boolean().notNull().default(false),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("planos_nome_unique").on(sql`lower(${tabela.nome})`),
        /** No máximo uma linha com `mais_vendido` verdadeiro. */
        uniqueIndex("planos_mais_vendido_unique")
            .on(tabela.mais_vendido)
            .where(sql`${tabela.mais_vendido}`),
    ],
);

/** Linhas imutáveis: mudar preço, cota ou funcionalidade insere uma versão nova. */
export const planoVersoes = pgTable(
    "plano_versoes",
    {
        id: colunaId(),
        plano_id: uuid()
            .notNull()
            .references(() => planos.id, { onDelete: "restrict" }),
        numero: integer().notNull(),
        preco_centavos: bigint({ mode: "number" }).notNull(),
        ...colunasTempo,
    },
    (tabela) => [uniqueIndex("plano_versoes_plano_numero_unique").on(tabela.plano_id, tabela.numero)],
);

export const planoFuncionalidades = pgTable(
    "plano_funcionalidades",
    {
        plano_versao_id: uuid()
            .notNull()
            .references(() => planoVersoes.id, { onDelete: "cascade" }),
        funcionalidade_id: uuid()
            .notNull()
            .references(() => funcionalidades.id, { onDelete: "restrict" }),
        /** Só preenchido nas funcionalidades de cota. */
        limite: integer(),
        ...colunasTempo,
    },
    (tabela) => [
        primaryKey({ columns: [tabela.plano_versao_id, tabela.funcionalidade_id] }),
        index("plano_funcionalidades_funcionalidade_index").on(tabela.funcionalidade_id),
    ],
);

/** O que uma empresa tem de diferente do plano; funcionalidade ausente segue o plano. */
export const empresaFuncionalidades = pgTable(
    "empresa_funcionalidades",
    {
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        funcionalidade_id: uuid()
            .notNull()
            .references(() => funcionalidades.id, { onDelete: "restrict" }),
        liberada: boolean().notNull(),
        /** Só nas funcionalidades de cota; vazio não limita. */
        limite: integer(),
        ...colunasTempo,
    },
    (tabela) => [
        primaryKey({ columns: [tabela.empresa_id, tabela.funcionalidade_id] }),
        index("empresa_funcionalidades_funcionalidade_index").on(tabela.funcionalidade_id),
    ],
);
