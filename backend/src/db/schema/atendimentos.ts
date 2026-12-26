import { AutorAtendimento, StatusAtendimento, TipoAtendimento } from "@fechadin/shared";
import { index, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { administradores } from "./admin";
import { colunaId, colunasTempo } from "./comum";
import { empresas, usuarios } from "./contas";

export const tipoAtendimentoEnum = pgEnum("tipo_atendimento", TipoAtendimento);
export const statusAtendimentoEnum = pgEnum("status_atendimento", StatusAtendimento);
export const autorAtendimentoEnum = pgEnum("autor_atendimento", AutorAtendimento);

export const atendimentos = pgTable(
    "atendimentos",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        /** Quem abriu. */
        usuario_id: uuid().references(() => usuarios.id, { onDelete: "set null" }),
        tipo: tipoAtendimentoEnum().notNull(),
        status: statusAtendimentoEnum().notNull().default(StatusAtendimento.RECEBIDO),
        assunto: text().notNull(),
        /** Última vez que a empresa abriu a conversa; resposta depois disso está não lida. */
        cliente_leu_em: timestamp({ withTimezone: true }),
        ...colunasTempo,
    },
    (tabela) => [
        index("atendimentos_empresa_index").on(tabela.empresa_id, tabela.criado_em),
        index("atendimentos_status_index").on(tabela.status),
    ],
);

/** Só inserção. */
export const atendimentoMensagens = pgTable(
    "atendimento_mensagens",
    {
        id: colunaId(),
        atendimento_id: uuid()
            .notNull()
            .references(() => atendimentos.id, { onDelete: "cascade" }),
        autor: autorAtendimentoEnum().notNull(),
        usuario_id: uuid().references(() => usuarios.id, { onDelete: "set null" }),
        administrador_id: uuid().references(() => administradores.id, { onDelete: "set null" }),
        texto: text().notNull(),
        ...colunasTempo,
    },
    (tabela) => [index("atendimento_mensagens_atendimento_index").on(tabela.atendimento_id, tabela.criado_em)],
);

export const atendimentoAnexos = pgTable(
    "atendimento_anexos",
    {
        id: colunaId(),
        mensagem_id: uuid()
            .notNull()
            .references(() => atendimentoMensagens.id, { onDelete: "cascade" }),
        chave: text().notNull(),
        ...colunasTempo,
    },
    (tabela) => [index("atendimento_anexos_mensagem_index").on(tabela.mensagem_id)],
);
