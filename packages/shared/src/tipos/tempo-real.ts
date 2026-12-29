/** Eventos que o servidor manda para a plataforma; o dado em si é buscado pela API. */
export type EventosTempoReal = {
    "orcamento.gerado": (dados: { orcamento_id: string; versao: number }) => void;
    "orcamento.visualizado": (dados: { orcamento_id: string }) => void;
    "orcamento.aprovado": (dados: { orcamento_id: string }) => void;
    "orcamento.alteracao_solicitada": (dados: { orcamento_id: string }) => void;
    /** Etapa paga, estornada ou iniciada por quem paga. */
    "pagamento.recebido": (dados: { orcamento_id: string }) => void;
    /** Conta de recebimento ou transferência mudou de situação. */
    "recebimento.atualizado": () => void;
    "assinatura.atualizada": (dados: { empresa_id: string }) => void;
    /** Item do catálogo criado, alterado ou excluído. */
    "catalogo.atualizado": () => void;
    /** Resposta do suporte ou mudança de situação. */
    "atendimento.atualizado": (dados: { atendimento_id: string }) => void;
};

/** Eventos que o servidor manda para o admin, na sala `admin`. */
export type EventosTempoRealAdmin = {
    "notificacao.criada": (dados: { notificacao_id: string }) => void;
    "atendimento.atualizado": (dados: { atendimento_id: string }) => void;
    /** Post, sugestão, tema ou publicação do site mudou. */
    "blog.atualizado": () => void;
    /** Algo que muda os números do painel: cadastro, assinatura, orçamento gerado. */
    "painel.atualizado": () => void;
};
