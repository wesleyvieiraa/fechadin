import {
    type AcaoAuditoria,
    TipoPedidoTitular,
    type EntidadeAuditoria,
    type PermissaoAdmin,
    type SobreposicoesPermissao,
    TipoNotificacaoAdmin,
} from "@fechadin/shared";
import { sql } from "drizzle-orm";
import { boolean, index, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { colunaId, colunasTempo } from "./comum";
import { empresas } from "./contas";

export const perfisAcesso = pgTable(
    "perfis_acesso",
    {
        id: colunaId(),
        nome: text().notNull(),
        descricao: text().notNull().default(""),
        /** Tem todas as permissões; `permissoes` é ignorada. */
        acesso_total: boolean().notNull().default(false),
        permissoes: jsonb().$type<PermissaoAdmin[]>().notNull().default([]),
        ...colunasTempo,
    },
    (tabela) => [uniqueIndex("perfis_acesso_nome_unique").on(sql`lower(${tabela.nome})`)],
);

export const administradores = pgTable(
    "administradores",
    {
        id: colunaId(),
        nome: text().notNull(),
        /** Sempre em minúsculas. */
        email: text().notNull(),
        senha_hash: text().notNull(),
        /** Segredo TOTP em base32, cifrado com `cifrar` de `utils/seguranca.ts`. */
        segredo_2fa_cifrado: text().notNull(),
        perfil_id: uuid()
            .notNull()
            .references(() => perfisAcesso.id, { onDelete: "restrict" }),
        /** Permissões liberadas ou negadas por cima do perfil. */
        sobreposicoes: jsonb().$type<SobreposicoesPermissao>().notNull().default({}),
        /** Sessões abertas antes deste instante não valem mais. */
        sessoes_validas_desde: timestamp({ withTimezone: true }),
        /** Conversa com o bot do Telegram que recebe os alertas; vazio sem Telegram conectado. */
        telegram_chat_id: text(),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("administradores_email_unique").on(tabela.email),
        index("administradores_perfil_index").on(tabela.perfil_id),
    ],
);

export const auditorias = pgTable(
    "auditorias",
    {
        id: colunaId(),
        administrador_id: uuid().references(() => administradores.id, { onDelete: "set null" }),
        acao: text().$type<AcaoAuditoria>().notNull(),
        entidade: text().$type<EntidadeAuditoria>().notNull(),
        entidade_id: uuid(),
        antes: jsonb().$type<Record<string, unknown>>(),
        depois: jsonb().$type<Record<string, unknown>>(),
        ip: text(),
        ...colunasTempo,
    },
    (tabela) => [
        index("auditorias_criado_em_index").on(tabela.criado_em),
        index("auditorias_entidade_index").on(tabela.entidade, tabela.entidade_id),
        index("auditorias_administrador_index").on(tabela.administrador_id),
    ],
);

export const tipoNotificacaoAdminEnum = pgEnum("tipo_notificacao_admin", TipoNotificacaoAdmin);

/** Sino de alertas do admin: uma caixa só, compartilhada por todos os administradores. */
export const notificacoesAdmin = pgTable(
    "notificacoes_admin",
    {
        id: colunaId(),
        tipo: tipoNotificacaoAdminEnum().notNull(),
        /** Identifica o fato (ex.: `ia_gasto_dia:2026-12-17`), para o mesmo alerta não sair duas vezes. */
        chave: text().notNull(),
        titulo: text().notNull(),
        mensagem: text().notNull(),
        dados: jsonb()
            .$type<{ empresa_id?: string; mes?: string; dia?: string; fila?: string }>()
            .notNull()
            .default({}),
        lida_em: timestamp({ withTimezone: true }),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("notificacoes_admin_chave_unique").on(tabela.chave),
        index("notificacoes_admin_criado_em_index").on(tabela.criado_em),
    ],
);

export const tipoPedidoTitularEnum = pgEnum("tipo_pedido_titular", TipoPedidoTitular);

/** Pedido de cliente final encaminhado pelo admin à empresa responsável pelos dados. Só inserção. */
export const pedidosTitular = pgTable(
    "pedidos_titular",
    {
        id: colunaId(),
        administrador_id: uuid().references(() => administradores.id, { onDelete: "set null" }),
        empresa_id: uuid().references(() => empresas.id, { onDelete: "set null" }),
        tipo: tipoPedidoTitularEnum().notNull(),
        /** Telefone ou e-mail informado pelo titular, como foi buscado. */
        contato: text().notNull(),
        observacao: text().notNull().default(""),
        ...colunasTempo,
    },
    (tabela) => [
        index("pedidos_titular_criado_em_index").on(tabela.criado_em),
        index("pedidos_titular_empresa_index").on(tabela.empresa_id),
    ],
);
