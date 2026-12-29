import type {
    MetodoPagamento,
    StatusCobranca,
    StatusContaPagamento,
    StatusTransferencia,
    TipoChavePix,
} from "../enums/cobranca";
import type { CondicoesCobranca } from "../esquemas/cobranca";
import type { PaginaResultado } from "./listagem";

/** Etapa do pagamento de um orçamento aprovado. */
export type EtapaPagamento = {
    /** A partir de 1. */
    numero: number;
    descricao: string;
    valor_centavos: number;
    /** `null` enquanto a empresa não cobrou a etapa. */
    status: StatusCobranca | null;
    /** Escolhidos por quem paga; `null` antes disso. */
    metodo: MetodoPagamento | null;
    parcelas: number | null;
    /** Com a taxa, quando ela fica com o cliente. */
    total_cobrado_centavos: number | null;
    /** Dia no formato AAAA-MM-DD. */
    pago_em: string | null;
};

/** Situação do pagamento na tela da empresa. */
export type PagamentoOrcamento = {
    etapas: EtapaPagamento[];
    /** Próxima etapa que a empresa pode cobrar; `null` com uma em aberto, com tudo pago ou sem conta aprovada. */
    proxima_etapa: number | null;
};

/** Situação do pagamento no link público. */
export type PagamentoPublico = {
    etapas: EtapaPagamento[];
    /** Etapa que o cliente pode pagar agora. */
    etapa_aberta: number | null;
    metodos: MetodoPagamento[];
    taxa_por: CondicoesCobranca["taxa_por"];
    /** O cadastro do cliente não tem CPF nem CNPJ. */
    pede_documento: boolean;
};

/** Um jeito de pagar a etapa aberta, com o total que o cliente desembolsa. */
export type OpcaoPagamento = {
    metodo: MetodoPagamento;
    parcelas: number;
    /** A diferença de centavos da divisão fica na última parcela. */
    valor_parcela_centavos: number;
    total_centavos: number;
};

export type PagamentoIniciado = {
    metodo: MetodoPagamento;
    parcelas: number;
    total_centavos: number;
    /** Só no Pix. */
    pix: { codigo: string; imagem: string } | null;
    /** Página do provedor em que se paga com cartão ou se abre o boleto. */
    url_pagamento: string;
};

export type PendenciaConta = {
    titulo: string;
    descricao: string;
    status: "pendente" | "em_analise" | "recusada";
    /** Página do provedor para enviar o documento; `null` quando não há uma. */
    url_envio: string | null;
};

export type Recebimento = {
    /** O plano e o ambiente permitem abrir a conta. */
    pode_ativar: boolean;
    /** `null` enquanto a empresa não abriu a conta. */
    status: StatusContaPagamento | null;
    pendencias: PendenciaConta[];
    /** `null` sem conta aprovada ou quando o provedor não respondeu. */
    saldo_centavos: number | null;
};

export type Transferencia = {
    id: string;
    valor_centavos: number;
    tipo_chave: TipoChavePix;
    chave_pix: string;
    status: StatusTransferencia;
    criado_em: string;
};

export type ListaTransferencias = PaginaResultado<Transferencia>;

/** Condição de pagamento repetida nos últimos orçamentos. */
export type CostumePagamento = {
    pagamento: string;
    parcelas: number | null;
    acrescimo_percentual: number | null;
    cobranca: CondicoesCobranca | null;
};
