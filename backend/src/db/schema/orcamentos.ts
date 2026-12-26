import { type ConteudoOrcamento, StatusOrcamento, TipoEventoOrcamento } from "@fechadin/shared";
import {
    bigint,
    index,
    integer,
    jsonb,
    pgEnum,
    pgTable,
    text,
    timestamp,
    uniqueIndex,
    uuid,
} from "drizzle-orm/pg-core";

import { colunaId, colunasTempo } from "./comum";
import { empresas } from "./contas";

export const statusOrcamentoEnum = pgEnum("status_orcamento", StatusOrcamento);
export const tipoEventoOrcamentoEnum = pgEnum("tipo_evento_orcamento", TipoEventoOrcamento);

/** Um por telefone e um por documento em cada empresa; os dois podem faltar. */
export const clientes = pgTable(
    "clientes",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        nome: text().notNull(),
        /** Número nacional, só com dígitos. */
        telefone: text(),
        email: text(),
        /** CPF ou CNPJ sem pontuação. */
        documento: text(),
        endereco: text(),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("clientes_empresa_telefone_unique").on(tabela.empresa_id, tabela.telefone),
        uniqueIndex("clientes_empresa_documento_unique").on(tabela.empresa_id, tabela.documento),
        index("clientes_empresa_nome_index").on(tabela.empresa_id, tabela.nome),
    ],
);

export const orcamentos = pgTable(
    "orcamentos",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        cliente_id: uuid().references(() => clientes.id, { onDelete: "set null" }),
        /** Sequencial por empresa, a partir de 1. */
        numero: integer().notNull(),
        status: statusOrcamentoEnum().notNull(),
        versao_atual: integer().notNull(),
        total_centavos: bigint({ mode: "number" }).notNull(),
        valido_ate: timestamp({ withTimezone: true }).notNull(),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("orcamentos_empresa_numero_unique").on(tabela.empresa_id, tabela.numero),
        index("orcamentos_empresa_criado_em_index").on(tabela.empresa_id, tabela.criado_em),
        index("orcamentos_cliente_index").on(tabela.cliente_id),
    ],
);

/** Só inserção: conteúdo e hash nunca mudam; as chaves dos PDFs são preenchidas uma vez, juntas. */
export const orcamentoVersoes = pgTable(
    "orcamento_versoes",
    {
        id: colunaId(),
        orcamento_id: uuid()
            .notNull()
            .references(() => orcamentos.id, { onDelete: "cascade" }),
        numero: integer().notNull(),
        conteudo: jsonb().$type<ConteudoOrcamento>().notNull(),
        /** SHA-256 de `conteudo` serializado com as chaves em ordem alfabética. */
        hash: text().notNull(),
        /** Folha A4. */
        pdf_chave: text(),
        /** Folha para celular; vazia nas versões geradas antes de ela existir. */
        pdf_celular_chave: text(),
        /** 32 bytes aleatórios em base64url; é o endereço público desta versão. */
        token: text().notNull(),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("orcamento_versoes_orcamento_numero_unique").on(tabela.orcamento_id, tabela.numero),
        uniqueIndex("orcamento_versoes_token_unique").on(tabela.token),
    ],
);

/** Só inserção. IP e navegador são os de quem abriu o link; ficam vazios no que a própria empresa faz. */
export const orcamentoEventos = pgTable(
    "orcamento_eventos",
    {
        id: colunaId(),
        orcamento_id: uuid()
            .notNull()
            .references(() => orcamentos.id, { onDelete: "cascade" }),
        tipo: tipoEventoOrcamentoEnum().notNull(),
        /** Hash da versão a que o evento se refere. */
        versao_hash: text().notNull(),
        nome: text(),
        mensagem: text(),
        ip: text(),
        user_agent: text(),
        ...colunasTempo,
    },
    (tabela) => [index("orcamento_eventos_orcamento_index").on(tabela.orcamento_id, tabela.criado_em)],
);

/** Fotos dos itens de cada versão. */
export const orcamentoArquivos = pgTable(
    "orcamento_arquivos",
    {
        id: colunaId(),
        orcamento_versao_id: uuid()
            .notNull()
            .references(() => orcamentoVersoes.id, { onDelete: "cascade" }),
        /** Posição do item no conteúdo da versão, a partir de 0. */
        item_posicao: integer().notNull(),
        chave: text().notNull(),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("orcamento_arquivos_versao_item_unique").on(tabela.orcamento_versao_id, tabela.item_posicao),
    ],
);
