import {
    CicloAssinatura,
    type EnderecoCobranca,
    OperacaoGateway,
    StatusAssinatura,
    StatusFatura,
    TipoDesconto,
    TipoEventoAssinatura,
    TipoFatura,
} from "@fechadin/shared";
import { sql } from "drizzle-orm";
import {
    bigint,
    boolean,
    date,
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
import { planoVersoes } from "./planos";
import { contasPagamento } from "./recebimentos";

export const statusAssinaturaEnum = pgEnum("status_assinatura", StatusAssinatura);
export const cicloAssinaturaEnum = pgEnum("ciclo_assinatura", CicloAssinatura);
export const tipoFaturaEnum = pgEnum("tipo_fatura", TipoFatura);
export const statusFaturaEnum = pgEnum("status_fatura", StatusFatura);
export const operacaoGatewayEnum = pgEnum("operacao_gateway", OperacaoGateway);
export const tipoEventoAssinaturaEnum = pgEnum("tipo_evento_assinatura", TipoEventoAssinatura);

export const assinaturas = pgTable(
    "assinaturas",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        plano_versao_id: uuid()
            .notNull()
            .references(() => planoVersoes.id, { onDelete: "restrict" }),
        status: statusAssinaturaEnum().notNull(),
        ciclo: cicloAssinaturaEnum().notNull().default(CicloAssinatura.MENSAL),
        teste_termina_em: timestamp({ withTimezone: true }),
        /** Último instante já pago; vazio no teste e no plano gratuito. */
        periodo_termina_em: timestamp({ withTimezone: true }),
        cancelada_em: timestamp({ withTimezone: true }),
        /** Orçamentos comprados à parte, gastos quando a cota do mês acaba. */
        cota_extra: integer().notNull().default(0),
        /** Preço mensal só desta empresa, enquanto ela estiver no plano atual. */
        preco_personalizado_centavos: bigint({ mode: "number" }),
        /** Plano pago sem cobrança. */
        cortesia: boolean().notNull().default(false),
        /** Vazio com `cortesia` vale até ser encerrada. */
        cortesia_termina_em: timestamp({ withTimezone: true }),
        /** Bloqueio feito pelo suporte, que não muda com pagamento. */
        bloqueio_manual_em: timestamp({ withTimezone: true }),
        /** Cupom aplicado; o desconto só vale enquanto o plano e o ciclo cobrados forem aceitos por ele. */
        cupom_id: uuid().references(() => cupons.id, { onDelete: "restrict" }),
        /** Faturas que ainda saem com desconto; vazio com `cupom_id` vale em todas. */
        cupom_faturas_restantes: integer(),
        proxima_plano_versao_id: uuid().references(() => planoVersoes.id, { onDelete: "restrict" }),
        proximo_ciclo: cicloAssinaturaEnum(),
        /** Quando a próxima versão passa a valer; vazio com ela preenchida espera o pagamento. */
        mudanca_em: timestamp({ withTimezone: true }),
        provedor: text(),
        provedor_cliente_id: text(),
        /** Informado por quem paga na contratação; não aparece nos orçamentos. */
        endereco_cobranca: jsonb().$type<EnderecoCobranca>(),
        /** Cobrança recorrente em vigor; vazio quando nada será cobrado de novo. */
        provedor_assinatura_id: text(),
        /** Token do cartão no provedor, cifrado; o número nunca é gravado. */
        provedor_cartao_token: text(),
        cartao_bandeira: text(),
        /** Últimos quatro dígitos. */
        cartao_final: text(),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("assinaturas_empresa_unique").on(tabela.empresa_id),
        index("assinaturas_plano_versao_index").on(tabela.plano_versao_id),
        index("assinaturas_status_index").on(tabela.status),
    ],
);

export const faturas = pgTable(
    "faturas",
    {
        id: colunaId(),
        /** Fica vazio quando a conta é excluída. */
        empresa_id: uuid().references(() => empresas.id, { onDelete: "set null" }),
        tipo: tipoFaturaEnum().notNull(),
        status: statusFaturaEnum().notNull(),
        /** Plano e ciclo que o pagamento libera; vazios no pacote extra. */
        plano_versao_id: uuid().references(() => planoVersoes.id, { onDelete: "restrict" }),
        ciclo: cicloAssinaturaEnum(),
        descricao: text().notNull(),
        valor_centavos: bigint({ mode: "number" }).notNull(),
        /** Quanto o cupom tirou do valor cheio. */
        desconto_centavos: bigint({ mode: "number" }).notNull().default(0),
        vencimento: date({ mode: "string" }).notNull(),
        pago_em: timestamp({ withTimezone: true }),
        url_pagamento: text().notNull(),
        provedor: text().notNull(),
        provedor_cobranca_id: text().notNull(),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("faturas_cobranca_unique").on(tabela.provedor, tabela.provedor_cobranca_id),
        index("faturas_empresa_index").on(tabela.empresa_id, tabela.vencimento),
    ],
);

/** Avisos dos provedores como chegaram; só `processado_em` muda depois. */
export const eventosWebhook = pgTable(
    "eventos_webhook",
    {
        id: colunaId(),
        provedor: text().notNull(),
        /** Conta de empresa que mandou o aviso; vazio nos da conta principal. */
        conta_pagamento_id: uuid().references(() => contasPagamento.id, { onDelete: "cascade" }),
        evento_id: text().notNull(),
        conteudo: jsonb().$type<unknown>().notNull(),
        /** Quando o job aplicou o aviso; vazio enquanto está na fila ou falhou. */
        processado_em: timestamp({ withTimezone: true }),
        ...colunasTempo,
    },
    (tabela) => [uniqueIndex("eventos_webhook_evento_unique").on(tabela.provedor, tabela.evento_id)],
);

/**
 * Chamadas ao provedor de pagamento e avisos dele descartados; linhas imutáveis. `enviado` e `recebido` já chegam
 * sem dado de cartão e com os dados pessoais ocultos.
 */
export const gatewayLogs = pgTable(
    "gateway_logs",
    {
        id: colunaId(),
        /** Sem chave estrangeira: a linha continua quando a conta é excluída. */
        empresa_id: uuid(),
        provedor: text().notNull(),
        operacao: operacaoGatewayEnum().notNull(),
        provedor_cobranca_id: text(),
        metodo: text().notNull(),
        caminho: text().notNull(),
        /** Vazio quando o provedor não respondeu. */
        status_http: integer(),
        duracao_ms: integer(),
        erro: text(),
        enviado: jsonb().$type<unknown>(),
        recebido: jsonb().$type<unknown>(),
        ...colunasTempo,
    },
    (tabela) => [
        index("gateway_logs_criado_em_index").on(tabela.criado_em),
        index("gateway_logs_empresa_index").on(tabela.empresa_id, tabela.criado_em),
    ],
);

/** História das assinaturas para os indicadores do admin; linhas imutáveis. */
export const assinaturaEventos = pgTable(
    "assinatura_eventos",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        tipo: tipoEventoAssinaturaEnum().notNull(),
        /** Mensalidade em vigor no momento, com a anual por 1/12. */
        mensalidade_centavos: bigint({ mode: "number" }).notNull(),
        ...colunasTempo,
    },
    (tabela) => [
        index("assinatura_eventos_tipo_index").on(tabela.tipo, tabela.criado_em),
        index("assinatura_eventos_empresa_index").on(tabela.empresa_id),
    ],
);

export const tipoDescontoEnum = pgEnum("tipo_desconto", TipoDesconto);

/** Código, desconto e duração não mudam depois de criado; cupom usado não é excluído. */
export const cupons = pgTable(
    "cupons",
    {
        id: colunaId(),
        /** Sempre em maiúsculas. */
        codigo: text().notNull(),
        descricao: text().notNull().default(""),
        tipo_desconto: tipoDescontoEnum().notNull(),
        /** Percentual (1 a 100) ou centavos, conforme `tipo_desconto`. */
        valor_desconto: bigint({ mode: "number" }).notNull(),
        /** Vazio: vale em todas as faturas. */
        quantidade_faturas: integer(),
        /** Último dia para usar; vazio sem prazo. */
        valido_ate: date({ mode: "string" }),
        limite_usos: integer(),
        /** Vazio: vale para todos os planos. */
        plano_ids: uuid()
            .array()
            .notNull()
            .default(sql`'{}'::uuid[]`),
        /** Vazio: vale no mensal e no anual. */
        ciclo: cicloAssinaturaEnum(),
        ativo: boolean().notNull().default(true),
        ...colunasTempo,
    },
    (tabela) => [uniqueIndex("cupons_codigo_unique").on(tabela.codigo)],
);

/** Uma linha por empresa que usou o cupom: é a contagem de usos. */
export const cupomUsos = pgTable(
    "cupom_usos",
    {
        id: colunaId(),
        cupom_id: uuid()
            .notNull()
            .references(() => cupons.id, { onDelete: "restrict" }),
        /** Fica vazio quando a conta é excluída, para o uso continuar contando. */
        empresa_id: uuid().references(() => empresas.id, { onDelete: "set null" }),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("cupom_usos_cupom_empresa_unique").on(tabela.cupom_id, tabela.empresa_id),
        index("cupom_usos_empresa_index").on(tabela.empresa_id),
    ],
);
