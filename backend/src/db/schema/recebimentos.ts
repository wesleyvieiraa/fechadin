import {
    MetodoPagamento,
    StatusCobranca,
    StatusContaPagamento,
    StatusTransferencia,
    TipoChavePix,
} from "@fechadin/shared";
import { bigint, date, index, integer, numeric, pgEnum, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { colunaId, colunasTempo } from "./comum";
import { empresas } from "./contas";
import { orcamentos } from "./orcamentos";

export const metodoPagamentoEnum = pgEnum("metodo_pagamento", MetodoPagamento);
export const statusCobrancaEnum = pgEnum("status_cobranca", StatusCobranca);
export const statusContaPagamentoEnum = pgEnum("status_conta_pagamento", StatusContaPagamento);
export const statusTransferenciaEnum = pgEnum("status_transferencia", StatusTransferencia);
export const tipoChavePixEnum = pgEnum("tipo_chave_pix", TipoChavePix);

/** Conta da empresa no provedor de pagamento, onde caem os pagamentos dos clientes dela. */
export const contasPagamento = pgTable(
    "contas_pagamento",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        provedor: text().notNull(),
        provedor_conta_id: text().notNull(),
        carteira_id: text().notNull(),
        /** Credencial da conta, cifrada; o provedor só a mostra na criação. */
        chave_cifrada: text().notNull(),
        status: statusContaPagamentoEnum().notNull(),
        ...colunasTempo,
    },
    (tabela) => [uniqueIndex("contas_pagamento_empresa_unique").on(tabela.empresa_id)],
);

/** Uma linha por etapa já cobrada de um orçamento aprovado. */
export const cobrancas = pgTable(
    "cobrancas",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        orcamento_id: uuid()
            .notNull()
            .references(() => orcamentos.id, { onDelete: "cascade" }),
        /** Posição nas condições do orçamento, a partir de 1. */
        etapa: integer().notNull(),
        descricao: text().notNull(),
        /** Valor da etapa, sem a taxa repassada. */
        valor_centavos: bigint({ mode: "number" }).notNull(),
        /** Comissão do sistema no momento da cobrança. */
        comissao_percentual: numeric({ precision: 5, scale: 2, mode: "number" }).notNull(),
        status: statusCobrancaEnum().notNull().default(StatusCobranca.PENDENTE),
        /** Daqui para baixo, vazio até o cliente escolher como pagar. */
        metodo: metodoPagamentoEnum(),
        parcelas: integer(),
        total_cobrado_centavos: bigint({ mode: "number" }),
        provedor_cliente_id: text(),
        provedor_cobranca_id: text(),
        /** Agrupa as parcelas do cartão. */
        provedor_parcelamento_id: text(),
        url_pagamento: text(),
        vencimento: date({ mode: "string" }),
        pago_em: date({ mode: "string" }),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("cobrancas_orcamento_etapa_unique").on(tabela.orcamento_id, tabela.etapa),
        index("cobrancas_empresa_index").on(tabela.empresa_id, tabela.criado_em),
    ],
);

/** Saídas da conta de recebimento para uma chave Pix escolhida pela empresa. */
export const transferencias = pgTable(
    "transferencias",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        /** Gerado pela tela: o mesmo pedido não vira duas transferências. */
        pedido_id: uuid().notNull(),
        valor_centavos: bigint({ mode: "number" }).notNull(),
        tipo_chave: tipoChavePixEnum().notNull(),
        chave_pix: text().notNull(),
        status: statusTransferenciaEnum().notNull().default(StatusTransferencia.PENDENTE),
        /** Vazio enquanto o provedor não confirmou que recebeu o pedido. */
        provedor_transferencia_id: text(),
        ...colunasTempo,
    },
    (tabela) => [
        uniqueIndex("transferencias_empresa_pedido_unique").on(tabela.empresa_id, tabela.pedido_id),
        index("transferencias_empresa_index").on(tabela.empresa_id, tabela.criado_em),
    ],
);
