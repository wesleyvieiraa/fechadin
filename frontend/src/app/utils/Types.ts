import {
    NOMES_STATUS_ATENDIMENTO,
    SituacaoOrcamento,
    StatusAssinatura,
    StatusAtendimento,
    type StatusCobranca,
    type StatusContaPagamento,
    StatusFatura,
    StatusOrcamento,
    type StatusTransferencia,
} from "@fechadin/shared";

export type VarianteCarimbo =
    | "neutro"
    | "contorno"
    | "marca"
    | "marcaCheia"
    | "alerta"
    | "alertaTracejado"
    | "sucesso"
    | "erro"
    | "dinheiroTracejado"
    | "dinheiroCheio";

type ConfigStatusOrcamento = {
    rotulo: string;
    variante: VarianteCarimbo;
    /** Mostra o valor do orçamento em verde. */
    fechado?: boolean;
};

export const STATUS_ORCAMENTO: Record<StatusOrcamento, ConfigStatusOrcamento> = {
    [StatusOrcamento.RASCUNHO]: { rotulo: "Rascunho", variante: "neutro" },
    [StatusOrcamento.AGUARDANDO_CONFIRMACAO]: { rotulo: "Aguardando confirmação", variante: "alerta" },
    [StatusOrcamento.GERADO]: { rotulo: "Gerado", variante: "contorno" },
    [StatusOrcamento.ENVIADO]: { rotulo: "Enviado", variante: "marca" },
    [StatusOrcamento.VISUALIZADO]: { rotulo: "Visualizado", variante: "marcaCheia" },
    [StatusOrcamento.APROVADO]: { rotulo: "Aprovado", variante: "sucesso", fechado: true },
    [StatusOrcamento.ALTERACAO_SOLICITADA]: { rotulo: "Alteração solicitada", variante: "alertaTracejado" },
    [StatusOrcamento.EXPIRADO]: { rotulo: "Expirado", variante: "erro" },
    [StatusOrcamento.PAGO_PARCIAL]: { rotulo: "Pago parcial", variante: "dinheiroTracejado", fechado: true },
    [StatusOrcamento.PAGO]: { rotulo: "Pago", variante: "dinheiroCheio", fechado: true },
};

export const SITUACOES_ORCAMENTO: Record<SituacaoOrcamento, { rotulo: string }> = {
    [SituacaoOrcamento.TODOS]: { rotulo: "Todos" },
    [SituacaoOrcamento.EM_ABERTO]: { rotulo: "Em aberto" },
    [SituacaoOrcamento.APROVADOS]: { rotulo: "Aprovados" },
    [SituacaoOrcamento.PAGOS]: { rotulo: "Pagos" },
    [SituacaoOrcamento.EXPIRADOS]: { rotulo: "Expirados" },
};

type ConfigStatus = { rotulo: string; variante: VarianteCarimbo };

export const STATUS_ASSINATURA: Record<StatusAssinatura, ConfigStatus> = {
    [StatusAssinatura.EM_TESTE]: { rotulo: "Em teste", variante: "marca" },
    [StatusAssinatura.ATIVA]: { rotulo: "Em dia", variante: "sucesso" },
    [StatusAssinatura.EM_ATRASO]: { rotulo: "Em atraso", variante: "alerta" },
    [StatusAssinatura.BLOQUEADA]: { rotulo: "Parada", variante: "erro" },
    [StatusAssinatura.CANCELADA]: { rotulo: "Encerrada", variante: "neutro" },
};

export const STATUS_ATENDIMENTO: Record<StatusAtendimento, ConfigStatus> = {
    [StatusAtendimento.RECEBIDO]: { rotulo: NOMES_STATUS_ATENDIMENTO.recebido, variante: "contorno" },
    [StatusAtendimento.EM_ANALISE]: { rotulo: NOMES_STATUS_ATENDIMENTO.em_analise, variante: "alerta" },
    [StatusAtendimento.RESOLVIDO]: { rotulo: NOMES_STATUS_ATENDIMENTO.resolvido, variante: "sucesso" },
};

export const STATUS_FATURA: Record<StatusFatura, ConfigStatus> = {
    [StatusFatura.PENDENTE]: { rotulo: "Em aberto", variante: "contorno" },
    [StatusFatura.PAGA]: { rotulo: "Paga", variante: "sucesso" },
    [StatusFatura.CANCELADA]: { rotulo: "Cancelada", variante: "neutro" },
    [StatusFatura.ESTORNADA]: { rotulo: "Estornada", variante: "erro" },
};

/** Etapa do pagamento de um orçamento; `nao_cobrada` é a que ainda não foi liberada para o cliente. */
export const STATUS_COBRANCA: Record<StatusCobranca | "nao_cobrada", ConfigStatus> = {
    nao_cobrada: { rotulo: "A cobrar", variante: "neutro" },
    pendente: { rotulo: "Aguardando", variante: "alerta" },
    paga: { rotulo: "Paga", variante: "sucesso" },
    estornada: { rotulo: "Estornada", variante: "erro" },
};

export const STATUS_CONTA_PAGAMENTO: Record<StatusContaPagamento, ConfigStatus> = {
    pendente: { rotulo: "Falta enviar dados", variante: "alerta" },
    em_analise: { rotulo: "Em análise", variante: "contorno" },
    aprovada: { rotulo: "Ativa", variante: "sucesso" },
    recusada: { rotulo: "Recusada", variante: "erro" },
};

export const STATUS_TRANSFERENCIA: Record<StatusTransferencia, ConfigStatus> = {
    pendente: { rotulo: "A caminho", variante: "alerta" },
    concluida: { rotulo: "Concluída", variante: "sucesso" },
    falhou: { rotulo: "Não saiu", variante: "erro" },
};
