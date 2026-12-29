import type {
    DadosAtivarRecebimento,
    MetodoPagamento,
    PendenciaConta,
    StatusContaPagamento,
    StatusFatura,
    StatusTransferencia,
    TipoChavePix,
} from "@fechadin/shared";

import { ErroApi } from "../../utils/erros";

/** Cobrança emitida pela conta da empresa. */
export type CobrancaSubconta = {
    id: string;
    /** Agrupa as parcelas do cartão; `null` na cobrança única. */
    parcelamento_id: string | null;
    /** Id da cobrança no sistema, enviado na criação. */
    referencia: string | null;
    status: StatusFatura;
    vencimento: string;
    pago_em: string | null;
    url_pagamento: string;
};

/** Custo do meio de pagamento: uma parte sobre o valor e outra fixa. */
export type TarifaPagamento = {
    metodo: MetodoPagamento;
    parcelas: number;
    percentual: number;
    fixo_centavos: number;
};

type DadosConta = Omit<DadosAtivarRecebimento, "aceite"> & {
    /** Sem endereço público, a conta é criada sem avisos. */
    webhook: { url: string; token: string; email: string } | null;
};

export type ContaCriada = { conta_id: string; carteira_id: string; chave: string };

type DadosPagador = { nome: string; documento: string };

type DadosCobrancaSubconta = {
    cliente_id: string;
    referencia: string;
    descricao: string;
    metodo: MetodoPagamento;
    parcelas: number;
    /** O que o cliente paga, somando as parcelas. */
    total_centavos: number;
    vencimento: string;
    /** Sobre o valor líquido; 0 não divide nada. */
    comissao_percentual: number;
};

type DadosTransferenciaSubconta = {
    referencia: string;
    valor_centavos: number;
    tipo_chave: TipoChavePix;
    chave_pix: string;
};

export type TransferenciaSubconta = { id: string; status: StatusTransferencia };

/** Do que o aviso fala; o estado atual é sempre consultado de novo. */
export type AvisoSubconta = { evento_id: string } & (
    | { assunto: "cobranca"; cobranca_id: string; referencia: string | null }
    | { assunto: "transferencia"; transferencia_id: string; referencia: string | null }
    | { assunto: "conta" }
);

/** Contas das empresas no provedor. `chave` é a credencial da conta em que se mexe. Toda falha vira `ErroPagamento`. */
export type ProvedorSubconta = {
    nome: string;
    /** Dados recusados viram `ErroRecebimento`. */
    criarConta: (dados: DadosConta) => Promise<ContaCriada>;
    consultarConta: (chave: string) => Promise<{ status: StatusContaPagamento; pendencias: PendenciaConta[] }>;
    /** Garante a chave que recebe os Pix das cobranças; repetir não cria outra. */
    prepararPix: (chave: string) => Promise<void>;
    /** Uma tarifa por método e, no cartão, uma por quantidade de parcelas até `parcelas`. */
    consultarTarifas: (chave: string, metodos: MetodoPagamento[], parcelas: number) => Promise<TarifaPagamento[]>;
    criarCliente: (chave: string, dados: DadosPagador) => Promise<string>;
    /** Dados recusados viram `ErroRecebimento`. */
    criarCobranca: (chave: string, dados: DadosCobrancaSubconta) => Promise<CobrancaSubconta>;
    consultarCobranca: (chave: string, cobrancaId: string) => Promise<CobrancaSubconta>;
    buscarPix: (chave: string, cobrancaId: string) => Promise<{ codigo: string; imagem: string }>;
    /** Repetir não lança erro; a que já foi paga lança. */
    cancelarCobranca: (
        chave: string,
        cobranca: { cobranca_id: string; parcelamento_id: string | null },
    ) => Promise<void>;
    consultarSaldo: (chave: string) => Promise<number>;
    /** Recusada, por saldo ou chave, vira `ErroRecebimento`: nesse caso nada saiu da conta. */
    transferir: (chave: string, dados: DadosTransferenciaSubconta) => Promise<TransferenciaSubconta>;
    consultarTransferencia: (chave: string, transferenciaId: string) => Promise<TransferenciaSubconta>;
    webhook: {
        /** Confere quem mandou, antes de qualquer leitura do conteúdo. */
        conferir: (cabecalhos: NodeJS.Dict<string | string[]>, token: string) => boolean;
        /** `null` para os avisos sem uso. */
        interpretar: (corpo: unknown) => AvisoSubconta | null;
    };
};

/** O provedor recusou os dados; vai para a tela como 422. */
export class ErroRecebimento extends ErroApi {
    constructor(mensagem: string) {
        super(422, mensagem);
    }
}
