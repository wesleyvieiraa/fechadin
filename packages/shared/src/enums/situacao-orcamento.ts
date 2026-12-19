import { StatusOrcamento } from "./status-orcamento";

/** Agrupamento de status usado nos filtros da lista de orçamentos. */
export const SituacaoOrcamento = {
    TODOS: "todos",
    EM_ABERTO: "em_aberto",
    APROVADOS: "aprovados",
    PAGOS: "pagos",
    EXPIRADOS: "expirados",
} as const;

export type SituacaoOrcamento = (typeof SituacaoOrcamento)[keyof typeof SituacaoOrcamento];

export const STATUS_POR_SITUACAO: Record<SituacaoOrcamento, StatusOrcamento[]> = {
    todos: Object.values(StatusOrcamento),
    em_aberto: [
        StatusOrcamento.RASCUNHO,
        StatusOrcamento.AGUARDANDO_CONFIRMACAO,
        StatusOrcamento.GERADO,
        StatusOrcamento.ENVIADO,
        StatusOrcamento.VISUALIZADO,
        StatusOrcamento.ALTERACAO_SOLICITADA,
    ],
    aprovados: [StatusOrcamento.APROVADO, StatusOrcamento.PAGO_PARCIAL],
    pagos: [StatusOrcamento.PAGO],
    expirados: [StatusOrcamento.EXPIRADO],
};
