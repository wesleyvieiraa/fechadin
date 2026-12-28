import {
    type ConfiguracaoConversa,
    DirecaoMensagem,
    EtapaConversa,
    type PendenciaCatalogo,
    type PendenciaModelo,
    type RascunhoConversa,
    StatusMidia,
    TipoMensagem,
    TipoMidia,
} from "@fechadin/shared";
import {
    type AnyPgColumn,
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
import { orcamentoVersoes } from "./orcamentos";

export const etapaConversaEnum = pgEnum("etapa_conversa", EtapaConversa);
export const direcaoMensagemEnum = pgEnum("direcao_mensagem", DirecaoMensagem);
export const tipoMensagemEnum = pgEnum("tipo_mensagem", TipoMensagem);
export const tipoMidiaEnum = pgEnum("tipo_midia", TipoMidia);
export const statusMidiaEnum = pgEnum("status_midia", StatusMidia);

/** Uma por empresa: a conversa dela com o número do sistema. */
export const conversas = pgTable(
    "conversas",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        etapa: etapaConversaEnum().notNull().default(EtapaConversa.LIVRE),
        /** Orçamentos em montagem, na ordem em que a pessoa os vê numerados; vazio na etapa livre. */
        rascunhos: jsonb().$type<RascunhoConversa[]>().notNull().default([]),
        /** Os últimos gerados na conversa, que ainda podem ser mudados ou copiados; um deles pode não existir mais. */
        orcamento_ids: uuid().array().notNull().default([]),
        /** Configuração inicial em andamento; vazio antes de começar e depois de terminar. */
        configuracao: jsonb().$type<ConfiguracaoConversa>(),
        /** O que o "sim" confirma na etapa `aguardando_modelo`; numa pergunta aberta, a oferta que continua valendo. */
        pendencia_modelo: jsonb().$type<PendenciaModelo>(),
        /** Preços oferecidos para guardar, à espera da resposta na etapa `aguardando_catalogo`. */
        pendencia_catalogo: jsonb().$type<PendenciaCatalogo>(),
        ultima_mensagem_em: timestamp({ withTimezone: true }),
        ...colunasTempo,
    },
    (tabela) => [uniqueIndex("conversas_empresa_unique").on(tabela.empresa_id)],
);

export const mensagens = pgTable(
    "mensagens",
    {
        id: colunaId(),
        conversa_id: uuid()
            .notNull()
            .references(() => conversas.id, { onDelete: "cascade" }),
        /** Id no WhatsApp; nas de saída, preenchido depois do envio. */
        message_id: text(),
        direcao: direcaoMensagemEnum().notNull(),
        tipo: tipoMensagemEnum().notNull(),
        /** Texto ou legenda. */
        texto: text().notNull().default(""),
        /** Só nas de saída: impede gravar a mesma resposta duas vezes. */
        chave_envio: text(),
        /** Versão cujo PDF vai como documento. */
        orcamento_versao_id: uuid().references(() => orcamentoVersoes.id, { onDelete: "cascade" }),
        /** Nas de entrada, quando a resposta foi gravada; nas de saída, quando o WhatsApp aceitou. */
        processada_em: timestamp({ withTimezone: true }),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("mensagens_message_id_unique").on(tabela.message_id),
        uniqueIndex("mensagens_chave_envio_unique").on(tabela.chave_envio),
        index("mensagens_conversa_index").on(tabela.conversa_id, tabela.criado_em),
        index("mensagens_criado_em_index").on(tabela.criado_em),
    ],
);

export const midias = pgTable(
    "midias",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        mensagem_id: uuid()
            .notNull()
            .references(() => mensagens.id, { onDelete: "cascade" }),
        /** Arquivo ou link de onde esta foi extraída. */
        midia_origem_id: uuid().references((): AnyPgColumn => midias.id, { onDelete: "cascade" }),
        tipo: tipoMidiaEnum().notNull(),
        status: statusMidiaEnum().notNull().default(StatusMidia.PENDENTE),
        mime: text().notNull().default(""),
        nome_arquivo: text(),
        tamanho_bytes: integer(),
        /** Id no provedor do WhatsApp, para baixar o conteúdo. */
        provedor_midia_id: text(),
        /** Endereço, quando a mídia é um link. */
        url: text(),
        /** Arquivo no armazenamento; vazio até baixar. */
        chave: text(),
        /** Cópia em PNG da imagem com fundo transparente, que o JPEG de `chave` perde. */
        chave_transparente: text(),
        /** Impressão visual de 64 bits em hexadecimal, só nas imagens. */
        hash: text(),
        /** Conteúdo lido: transcrição, texto do documento ou da página. */
        texto: text(),
        expira_em: timestamp({ withTimezone: true }).notNull(),
        ...colunasTempo,
    },
    (tabela) => [
        index("midias_empresa_index").on(tabela.empresa_id),
        index("midias_mensagem_index").on(tabela.mensagem_id),
        index("midias_expira_em_index").on(tabela.expira_em),
    ],
);
