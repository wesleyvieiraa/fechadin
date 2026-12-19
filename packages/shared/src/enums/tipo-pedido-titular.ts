/** O que o cliente final pediu sobre os próprios dados. */
export const TipoPedidoTitular = {
    ACESSO: "acesso",
    CORRECAO: "correcao",
    EXCLUSAO: "exclusao",
    PORTABILIDADE: "portabilidade",
    OUTRO: "outro",
} as const;

export type TipoPedidoTitular = (typeof TipoPedidoTitular)[keyof typeof TipoPedidoTitular];

export const NOMES_TIPO_PEDIDO_TITULAR: Record<TipoPedidoTitular, string> = {
    acesso: "Acesso aos dados",
    correcao: "Correção dos dados",
    exclusao: "Exclusão dos dados",
    portabilidade: "Cópia dos dados",
    outro: "Outro pedido",
};
