import { OrigemItemCatalogo } from "@fechadin/shared";
import { sql } from "drizzle-orm";
import {
    bigint,
    customType,
    index,
    integer,
    pgEnum,
    pgTable,
    text,
    timestamp,
    uniqueIndex,
    uuid,
    vector,
} from "drizzle-orm/pg-core";

import { colunaId, colunasTempo } from "./comum";
import { empresas } from "./contas";
import { orcamentoVersoes } from "./orcamentos";

export const DIMENSOES_EMBEDDING = 1536;

export const origemItemCatalogoEnum = pgEnum("origem_item_catalogo", OrigemItemCatalogo);

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

/** O vetor e o modelo que o gerou mudam sempre juntos; vetores de modelos diferentes não se comparam. */
const colunasEmbedding = {
    embedding: vector({ dimensions: DIMENSOES_EMBEDDING }),
    embedding_modelo: text(),
};

/** Produtos e serviços da empresa com preço, vindos da tela ou da conversa. */
export const catalogoItens = pgTable(
    "catalogo_itens",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        nome: text().notNull(),
        /** `nome` e `unidade` como `NomeItemUtil` os compara: sem acento, maiúscula nem pontuação. */
        nome_normalizado: text().notNull(),
        unidade: text().notNull().default(""),
        unidade_normalizada: text().notNull().default(""),
        descricao: text().notNull().default(""),
        preco_centavos: bigint({ mode: "number" }).notNull(),
        origem: origemItemCatalogoEnum().notNull(),
        /** `sem_acento` é criada na migration: a `unaccent` não é imutável e não pode ser usada em coluna gerada. */
        busca: tsvector()
            .notNull()
            .generatedAlwaysAs(sql`to_tsvector('portuguese', sem_acento(nome || ' ' || descricao))`),
        ...colunasEmbedding,
        ...colunasTempo,
    },
    (tabela) => [
        // Também é o índice da busca, que percorre só os itens de uma empresa.
        uniqueIndex("catalogo_itens_empresa_nome_unique").on(
            tabela.empresa_id,
            tabela.nome_normalizado,
            tabela.unidade_normalizada,
        ),
    ],
);

/** Outro jeito de chamar um item do catálogo; cada termo aponta para um item só. */
export const catalogoApelidos = pgTable(
    "catalogo_apelidos",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        catalogo_item_id: uuid()
            .notNull()
            .references(() => catalogoItens.id, { onDelete: "cascade" }),
        /** Normalizado como `catalogo_itens.nome_normalizado`. */
        termo: text().notNull(),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("catalogo_apelidos_empresa_termo_unique").on(tabela.empresa_id, tabela.termo),
        index("catalogo_apelidos_item_index").on(tabela.catalogo_item_id),
    ],
);

/** Itens da versão atual dos orçamentos enviados, copiados para a busca de preços. */
export const orcamentoItensIndice = pgTable(
    "orcamento_itens_indice",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        orcamento_versao_id: uuid()
            .notNull()
            .references(() => orcamentoVersoes.id, { onDelete: "cascade" }),
        /** Posição no conteúdo da versão, a partir de 0. */
        posicao: integer().notNull(),
        numero_orcamento: integer().notNull(),
        descricao: text().notNull(),
        descricao_normalizada: text().notNull(),
        unidade: text().notNull(),
        unidade_normalizada: text().notNull(),
        /** Antes de qualquer desconto. */
        valor_unitario_centavos: bigint({ mode: "number" }).notNull(),
        emitido_em: timestamp({ withTimezone: true }).notNull(),
        busca: tsvector()
            .notNull()
            .generatedAlwaysAs(sql`to_tsvector('portuguese', sem_acento(descricao))`),
        ...colunasEmbedding,
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("orcamento_itens_indice_versao_posicao_unique").on(tabela.orcamento_versao_id, tabela.posicao),
        index("orcamento_itens_indice_empresa_index").on(tabela.empresa_id),
    ],
);
