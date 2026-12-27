import { CampoOrcamento, CAMPOS_VISIVEIS_PADRAO, FonteTemplate, FormatoPdf, LayoutTemplate } from "@fechadin/shared";
import { pgEnum, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { colunaId, colunasTempo } from "./comum";
import { empresas } from "./contas";

export const layoutTemplateEnum = pgEnum("layout_template", LayoutTemplate);

export const fonteTemplateEnum = pgEnum("fonte_template", FonteTemplate);

export const campoOrcamentoEnum = pgEnum("campo_orcamento", CampoOrcamento);

export const formatoPdfEnum = pgEnum("formato_pdf", FormatoPdf);

export const templates = pgTable(
    "templates",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        layout: layoutTemplateEnum().notNull().default(LayoutTemplate.MODERNO),
        /** `#rrggbb` em minúsculas. */
        cor_principal: text(),
        /** A que valia antes da última troca de `cor_principal`; `null` quando ela nunca mudou. */
        cor_principal_anterior: text(),
        /** `#rrggbb` em minúsculas; `null` usa os tons neutros do modelo. */
        cor_secundaria: text(),
        fonte: fonteTemplateEnum().notNull().default(FonteTemplate.MODERNA),
        campos_visiveis: campoOrcamentoEnum().array().notNull().default(CAMPOS_VISIVEIS_PADRAO),
        /** Arquivo que vai no WhatsApp; os dois formatos são sempre gerados. */
        formato_envio: formatoPdfEnum().notNull().default(FormatoPdf.A4),
        /** Chave do arquivo no armazenamento, não a URL. */
        logo_chave: text(),
        ...colunasTempo,
    },
    (tabela) => [uniqueIndex("templates_empresa_unique").on(tabela.empresa_id)],
);
