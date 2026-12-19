import { EventoConversao, PlataformaAnuncio } from "@fechadin/shared";
import { pgEnum, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { colunaId, colunasTempo } from "./comum";
import { empresas } from "./contas";

export const eventoConversaoEnum = pgEnum("evento_conversao", EventoConversao);
export const plataformaAnuncioEnum = pgEnum("plataforma_anuncio", PlataformaAnuncio);

/**
 * Visita que originou o cadastro, guardada só quando a pessoa aceitou os cookies de anúncios; sem a linha, nenhuma
 * conversão da empresa é enviada.
 */
export const empresaAtribuicoes = pgTable("empresa_atribuicoes", {
    empresa_id: uuid()
        .primaryKey()
        .references(() => empresas.id, { onDelete: "cascade" }),
    gclid: text(),
    gbraid: text(),
    wbraid: text(),
    fbc: text(),
    fbp: text(),
    ip: text().notNull(),
    user_agent: text(),
    /** Mesmo id do evento disparado pelo Pixel no navegador, para a Meta deduplicar. */
    evento_cadastro_id: uuid().notNull(),
    ...colunasTempo,
});

/** Conversão já aceita por uma plataforma; a unicidade impede o reenvio. */
export const conversoesAnuncio = pgTable(
    "conversoes_anuncio",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        evento: eventoConversaoEnum().notNull(),
        plataforma: plataformaAnuncioEnum().notNull(),
        ...colunasTempo,
    },
    (tabela) => [uniqueIndex("conversoes_anuncio_unique").on(tabela.empresa_id, tabela.evento, tabela.plataforma)],
);
