import {
    type ConteudoPost,
    NaturezaPost,
    SituacaoPublicacao,
    SituacaoSugestaoPost,
    StatusPost,
    TipoSugestaoPost,
} from "@fechadin/shared";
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
    timestamp,
    uniqueIndex,
    uuid,
} from "drizzle-orm/pg-core";

import { administradores } from "./admin";
import { colunaId, colunasTempo } from "./comum";
import { ramoAtividadeEnum } from "./contas";

export const statusPostEnum = pgEnum("status_post", StatusPost);
export const naturezaPostEnum = pgEnum("natureza_post", NaturezaPost);
export const tipoSugestaoPostEnum = pgEnum("tipo_sugestao_post", TipoSugestaoPost);
export const situacaoSugestaoPostEnum = pgEnum("situacao_sugestao_post", SituacaoSugestaoPost);
export const situacaoPublicacaoEnum = pgEnum("situacao_publicacao", SituacaoPublicacao);

export const blogPosts = pgTable(
    "blog_posts",
    {
        id: colunaId(),
        /** Último segmento da URL; não muda depois da primeira publicação. */
        endereco: text().notNull(),
        status: statusPostEnum().notNull().default(StatusPost.RASCUNHO),
        natureza: naturezaPostEnum().notNull(),
        /** Texto em edição. */
        conteudo: jsonb().$type<ConteudoPost>().notNull(),
        /** Cópia que o site usa; vazia antes da primeira publicação. */
        conteudo_publicado: jsonb().$type<ConteudoPost>(),
        /** Primeira publicação. */
        publicado_em: timestamp({ withTimezone: true }),
        /** Última publicação que mudou o texto. */
        modificado_em: timestamp({ withTimezone: true }),
        intervalo_revisao_meses: integer().notNull(),
        revisar_em: date(),
        afirmacoes: jsonb().$type<string[]>().notNull().default([]),
        gerado_por_ia: boolean().notNull().default(false),
        /** Caminho que recebe o endereço do post arquivado; vazio responde 404. */
        redirecionar_para: text(),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("blog_posts_endereco_unique").on(tabela.endereco),
        index("blog_posts_status_index").on(tabela.status, tabela.revisar_em),
    ],
);

/** Fila de temas: os sem `usado_em`, na ordem de `posicao`. */
export const blogTemas = pgTable(
    "blog_temas",
    {
        id: colunaId(),
        titulo: text().notNull(),
        /** Busca do Google que o post quer atender. */
        palavra_chave: text().notNull().default(""),
        ramo: ramoAtividadeEnum(),
        observacoes: text().notNull().default(""),
        posicao: integer().notNull(),
        usado_em: timestamp({ withTimezone: true }),
        post_id: uuid().references(() => blogPosts.id, { onDelete: "set null" }),
        ...colunasTempo,
    },
    (tabela) => [
        index("blog_temas_posicao_index").on(tabela.posicao),
        index("blog_temas_post_index").on(tabela.post_id),
    ],
);

export const blogSugestoes = pgTable(
    "blog_sugestoes",
    {
        id: colunaId(),
        post_id: uuid()
            .notNull()
            .references(() => blogPosts.id, { onDelete: "cascade" }),
        tipo: tipoSugestaoPostEnum().notNull(),
        situacao: situacaoSugestaoPostEnum().notNull().default(SituacaoSugestaoPost.PENDENTE),
        motivo: text().notNull(),
        trecho: text().notNull().default(""),
        conteudo: jsonb().$type<ConteudoPost>(),
        /** O que o texto novo cita e precisa de conferência. */
        afirmacoes: jsonb().$type<string[]>().notNull().default([]),
        redirecionar_para: text(),
        /** Post que recebe o texto em "juntar". */
        destino_id: uuid().references(() => blogPosts.id, { onDelete: "cascade" }),
        decidida_em: timestamp({ withTimezone: true }),
        ...colunasTempo,
    },
    (tabela) => [
        index("blog_sugestoes_post_index").on(tabela.post_id, tabela.situacao),
        index("blog_sugestoes_criado_em_index").on(tabela.criado_em),
    ],
);

/** Pedidos de publicação da landing. */
export const blogPublicacoes = pgTable(
    "blog_publicacoes",
    {
        id: colunaId(),
        administrador_id: uuid().references(() => administradores.id, { onDelete: "set null" }),
        situacao: situacaoPublicacaoEnum().notNull().default(SituacaoPublicacao.EM_ANDAMENTO),
        /** Id da execução no provedor; vazio até ela ser encontrada. */
        provedor_execucao_id: text(),
        disparada_em: timestamp({ withTimezone: true }),
        erro: text(),
        concluida_em: timestamp({ withTimezone: true }),
        ...colunasTempo,
    },
    (tabela) => [index("blog_publicacoes_criado_em_index").on(tabela.criado_em)],
);

/** Search Console: uma linha por post e dia, regravada enquanto o Google ajusta os números. */
export const blogAcessos = pgTable(
    "blog_acessos",
    {
        id: colunaId(),
        post_id: uuid()
            .notNull()
            .references(() => blogPosts.id, { onDelete: "cascade" }),
        dia: date().notNull(),
        cliques: integer().notNull(),
        impressoes: integer().notNull(),
        posicao: numeric({ precision: 7, scale: 2, mode: "number" }).notNull(),
        ...colunasTempo,
    },
    (tabela) => [uniqueIndex("blog_acessos_post_dia_unique").on(tabela.post_id, tabela.dia)],
);

/** Search Console: termos de busca do site nos últimos 28 dias; a tabela é trocada inteira a cada leitura. */
export const termosBusca = pgTable(
    "termos_busca",
    {
        id: colunaId(),
        termo: text().notNull(),
        cliques: integer().notNull(),
        impressoes: integer().notNull(),
        posicao: numeric({ precision: 7, scale: 2, mode: "number" }).notNull(),
        ...colunasTempo,
    },
    (tabela) => [uniqueIndex("termos_busca_termo_unique").on(tabela.termo)],
);
