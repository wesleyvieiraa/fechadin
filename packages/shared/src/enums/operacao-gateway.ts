/** Chamadas ao provedor de pagamento e, em `RECEBER_AVISO`, avisos dele que o sistema não aproveitou. */
export const OperacaoGateway = {
    SALVAR_CLIENTE: "salvar_cliente",
    CRIAR_ASSINATURA: "criar_assinatura",
    ATUALIZAR_ASSINATURA: "atualizar_assinatura",
    CANCELAR_ASSINATURA: "cancelar_assinatura",
    MUDAR_FORMA_PAGAMENTO: "mudar_forma_pagamento",
    TOKENIZAR_CARTAO: "tokenizar_cartao",
    DEFINIR_CARTAO: "definir_cartao",
    CRIAR_COBRANCA: "criar_cobranca",
    LISTAR_COBRANCAS: "listar_cobrancas",
    CONSULTAR_COBRANCA: "consultar_cobranca",
    PAGAR_COM_CARTAO: "pagar_com_cartao",
    GERAR_PIX: "gerar_pix",
    CANCELAR_COBRANCA: "cancelar_cobranca",
    RECEBER_AVISO: "receber_aviso",
} as const;

export type OperacaoGateway = (typeof OperacaoGateway)[keyof typeof OperacaoGateway];
