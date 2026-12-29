import { sql } from "drizzle-orm";
import { check, integer, numeric, pgTable } from "drizzle-orm/pg-core";

import { colunasTempo } from "./comum";

/** Configuração global do sistema: uma única linha, com uma coluna por opção. */
export const configuracoes = pgTable(
    "configuracoes",
    {
        id: integer().primaryKey().default(1),
        dias_teste: integer().notNull().default(7),
        /** Silêncio na conversa antes de processar as mensagens recebidas. */
        agrupamento_segundos: integer().notNull().default(45),
        /** Parte do sistema nos pagamentos pelo link, sobre o valor líquido; 0 não divide nada. */
        comissao_link_percentual: numeric({ precision: 5, scale: 2, mode: "number" }).notNull().default(0),
        /** Multiplica a PTAX no custo de IA em reais. */
        fator_cambio: numeric({ precision: 6, scale: 4, mode: "number" }).notNull().default(1.07),
        /** Gasto de IA de uma empresa no mês, em centavos de real, acima do qual o admin é avisado. */
        ia_limite_empresa_mes_centavos: integer().notNull().default(4_000),
        /** Gasto de IA de todas as empresas no dia, em centavos de real, acima do qual o admin é avisado. */
        ia_limite_dia_centavos: integer().notNull().default(10_000),
        ...colunasTempo,
    },
    (tabela) => [check("configuracoes_linha_unica", sql`${tabela.id} = 1`)],
);
