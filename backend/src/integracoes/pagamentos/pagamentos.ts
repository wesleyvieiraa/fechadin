import type { IncomingHttpHeaders } from "node:http";

import type { CicloAssinatura, DadosCartao, EnderecoCobranca, PixFatura, StatusFatura } from "@fechadin/shared";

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
    endereco: EnderecoCobranca;
};

type DadosAssinatura = {
    cliente_id: string;
    referencia: string;
    descricao: string;
    valor_centavos: number;
    ciclo: CicloAssinatura;
    primeiro_vencimento: string;
    /** Com ele, cada cobrança é debitada no cartão no dia do vencimento. */
    cartao_token: string | null;
};

type DadosTokenizacao = {
    cliente_id: string;
    cartao: DadosCartao;
    email: string;
    /** Do aparelho de quem digitou o cartão, nunca do servidor. */
    ip: string;
};

export type CartaoTokenizado = { token: string; bandeira: string; final: string };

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
    /** Troca o cartão por um token, sem cobrar; cartão que não passa vira `ErroCartao`. */
    tokenizarCartao: (dados: DadosTokenizacao) => Promise<CartaoTokenizado>;
    /** Passa a debitar a recorrência no cartão, inclusive as cobranças pendentes, no vencimento de cada uma. */
    definirCartaoAssinatura: (assinaturaId: string, cartaoToken: string) => Promise<void>;
    /** Volta a deixar a escolha da forma de pagamento para quem paga. */
    removerCartaoAssinatura: (assinaturaId: string) => Promise<void>;
    /** Encerra a recorrência e as cobranças em aberto; repetir não lança erro. */
    cancelarAssinatura: (assinaturaId: string) => Promise<void>;
    criarCobranca: (dados: DadosCobranca) => Promise<CobrancaProvedor>;
    /** Cobra na hora, mesmo antes do vencimento; a já paga é devolvida sem cobrar de novo. */
    pagarComCartao: (cobrancaId: string, cartaoToken: string) => Promise<CobrancaProvedor>;
    buscarPix: (cobrancaId: string) => Promise<PixFatura>;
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

/** O cartão foi recusado; vai para a tela como 422. */
export class ErroCartao extends ErroApi {
    constructor() {
        super(422, "O cartão não foi aceito. Confira os dados ou use outro cartão.");
    }
}
