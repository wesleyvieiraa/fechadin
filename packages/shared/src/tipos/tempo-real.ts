/** Eventos que o servidor manda para a plataforma; o dado em si é buscado pela API. */
export type EventosTempoReal = {
    "orcamento.gerado": (dados: { orcamento_id: string; versao: number }) => void;
    "orcamento.visualizado": (dados: { orcamento_id: string }) => void;
    "orcamento.aprovado": (dados: { orcamento_id: string }) => void;
    "orcamento.alteracao_solicitada": (dados: { orcamento_id: string }) => void;
    "assinatura.atualizada": (dados: { empresa_id: string }) => void;
};

/** Eventos que o servidor manda para o admin, na sala `admin`. */
export type EventosTempoRealAdmin = {
    "notificacao.criada": (dados: { notificacao_id: string }) => void;
    /** Algo que muda os números do painel: cadastro, assinatura, orçamento gerado. */
    "painel.atualizado": () => void;
};
