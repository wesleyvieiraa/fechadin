import { type OrigemCadastro, PapelUsuario, RamoAtividade, TipoConsentimento, type Uf } from "@fechadin/shared";
import {
    boolean,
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

import { colunaId, colunasTempo } from "./comum";

export const ramoAtividadeEnum = pgEnum("ramo_atividade", RamoAtividade);
export const papelUsuarioEnum = pgEnum("papel_usuario", PapelUsuario);
export const tipoConsentimentoEnum = pgEnum("tipo_consentimento", TipoConsentimento);

export const empresas = pgTable(
    "empresas",
    {
        id: colunaId(),
        nome: text().notNull(),
        ramo: ramoAtividadeEnum().notNull(),
        /** Preenchido só com o ramo "outro". */
        ramo_outro: text(),
        /** Só dígitos, com o código do país e o nono dígito dos celulares. */
        wa_id: text().notNull(),
        origem: jsonb().$type<OrigemCadastro>().notNull(),
        /** CPF ou CNPJ sem pontuação; o CNPJ pode ter letras maiúsculas. */
        documento: text(),
        /** Número nacional, só com dígitos. */
        telefone: text(),
        email: text(),
        cep: text(),
        logradouro: text(),
        numero: text(),
        complemento: text(),
        bairro: text(),
        cidade: text(),
        uf: text().$type<Uf>(),
        assistente_encerrado_em: timestamp({ withTimezone: true }),
        /** Cupom do link da landing, já normalizado; só sugerido na contratação. */
        cupom_cadastro: text(),
        /** Último aviso de que a conta sem uso será excluída; vale enquanto não houver atividade depois dele. */
        inatividade_avisada_em: timestamp({ withTimezone: true }),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("empresas_wa_id_unique").on(tabela.wa_id),
        index("empresas_criado_em_index").on(tabela.criado_em),
    ],
);

export const empresaConfiguracoes = pgTable("empresa_configuracoes", {
    empresa_id: uuid()
        .primaryKey()
        .references(() => empresas.id, { onDelete: "cascade" }),
    pagamento_padrao: text().notNull(),
    /** Os dois preenchidos ou os dois vazios. */
    parcelas_padrao: integer(),
    /** Sobre o total do orçamento; 0 é sem juros. */
    acrescimo_padrao_percentual: numeric({ precision: 5, scale: 2, mode: "number" }),
    validade_padrao_dias: integer().notNull(),
    observacoes_padrao: text(),
    ...colunasTempo,
});

export const usuarios = pgTable(
    "usuarios",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        nome: text().notNull(),
        /** Sempre em minúsculas. */
        email: text().notNull(),
        senha_hash: text().notNull(),
        /** Gerada pelo sistema e enviada no WhatsApp; vale só até o primeiro acesso à plataforma. */
        senha_provisoria: boolean().notNull().default(false),
        papel: papelUsuarioEnum().notNull(),
        email_verificado_em: timestamp({ withTimezone: true }),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("usuarios_email_unique").on(tabela.email),
        index("usuarios_empresa_index").on(tabela.empresa_id),
    ],
);

/** Só inserção: cada aceite é uma linha nova. */
export const consentimentos = pgTable(
    "consentimentos",
    {
        id: colunaId(),
        usuario_id: uuid()
            .notNull()
            .references(() => usuarios.id, { onDelete: "cascade" }),
        tipo: tipoConsentimentoEnum().notNull(),
        versao_documento: text().notNull(),
        /** Vazio no aceite feito pelo WhatsApp. */
        ip: text(),
        /** Id, no WhatsApp, da mensagem que aceitou. */
        message_id: text(),
        ...colunasTempo,
    },
    (tabela) => [index("consentimentos_usuario_index").on(tabela.usuario_id)],
);

/**
 * Registro de acesso de cada login na plataforma, guardado por 6 meses. Não depende do cascade: com a conta
 * excluída, a linha fica sem empresa e sem usuário até vencer.
 */
export const registrosAcesso = pgTable(
    "registros_acesso",
    {
        id: colunaId(),
        empresa_id: uuid().references(() => empresas.id, { onDelete: "set null" }),
        usuario_id: uuid().references(() => usuarios.id, { onDelete: "set null" }),
        ip: text().notNull(),
        user_agent: text(),
        ...colunasTempo,
    },
    (tabela) => [
        index("registros_acesso_empresa_index").on(tabela.empresa_id, tabela.criado_em),
        index("registros_acesso_criado_em_index").on(tabela.criado_em),
    ],
);
