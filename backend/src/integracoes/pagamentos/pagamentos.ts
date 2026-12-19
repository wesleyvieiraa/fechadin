import type { IncomingHttpHeaders } from "node:http";

import type { CicloAssinatura, StatusFatura } from "@fechadin/shared";

import { ErroApi } from "../../utils/erros";

/** Cobrança no mesmo formato para todos os provedores; dias no calendário de Brasília. */
export type CobrancaProvedor = {
    id: string;
    /** Assinatura que gerou a cobrança; `null` na avulsa. */
    assinatura_id: string | null;
    /** Id da empresa, enviado na criação. */
    referencia: string | null;
    status: StatusFatura;
    valor_centavos: number;
    vencimento: string;
    pago_em: string | null;
    url_pagamento: string;
};

export type EventoPagamento = { evento_id: string; cobranca: CobrancaProvedor };

type DadosCliente = {
    /** Com id, atualiza o cadastro que já existe. */
    id: string | null;
    referencia: string;
    nome: string;
    documento: string;
};

type DadosAssinatura = {
    cliente_id: string;
    referencia: string;
    descricao: string;
    valor_centavos: number;
    ciclo: CicloAssinatura;
    primeiro_vencimento: string;
};

type DadosCobranca = {
    cliente_id: string;
    referencia: string;
    descricao: string;
    valor_centavos: number;
    vencimento: string;
};

/** Toda falha vira `ErroPagamento`. */
export type ProvedorPagamento = {
    nome: string;
    /** Menor valor que o provedor aceita cobrar. */
    valor_minimo_centavos: number;
    salvarCliente: (dados: DadosCliente) => Promise<string>;
    /** Devolve também as cobranças já geradas. */
    criarAssinatura: (dados: DadosAssinatura) => Promise<{ id: string; cobrancas: CobrancaProvedor[] }>;
    /** Muda as próximas cobranças e as pendentes, que são devolvidas. */
    atualizarAssinatura: (
        assinaturaId: string,
        dados: Pick<DadosAssinatura, "descricao" | "valor_centavos">,
    ) => Promise<CobrancaProvedor[]>;
    /** Encerra a recorrência e as cobranças em aberto; repetir não lança erro. */
    cancelarAssinatura: (assinaturaId: string) => Promise<void>;
    criarCobranca: (dados: DadosCobranca) => Promise<CobrancaProvedor>;
    /** Repetir não lança erro. */
    cancelarCobranca: (cobrancaId: string) => Promise<void>;
    webhook: {
        /** Confere quem mandou, antes de qualquer leitura do conteúdo. */
        conferir: (cabecalhos: IncomingHttpHeaders) => boolean;
        /** `null` para os avisos que não são de cobrança. */
        interpretar: (corpo: unknown) => EventoPagamento | null;
    };
};

/** Chega ao front como 502 com um texto geral; o motivo técnico fica em `cause`, para o log. */
export class ErroPagamento extends ErroApi {
    constructor(motivo: string) {
        super(502, "O sistema de pagamento não respondeu. Tente de novo em alguns minutos.");

        this.cause = motivo;
    }
}
