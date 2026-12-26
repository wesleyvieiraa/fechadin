export const TipoAtendimento = {
    SUPORTE: "suporte",
    PROBLEMA: "problema",
    SUGESTAO: "sugestao",
} as const;

export type TipoAtendimento = (typeof TipoAtendimento)[keyof typeof TipoAtendimento];

export const NOMES_TIPO_ATENDIMENTO: Record<TipoAtendimento, string> = {
    suporte: "Suporte",
    problema: "Problema",
    sugestao: "Sugestão",
};

export const StatusAtendimento = {
    RECEBIDO: "recebido",
    EM_ANALISE: "em_analise",
    RESOLVIDO: "resolvido",
} as const;

export type StatusAtendimento = (typeof StatusAtendimento)[keyof typeof StatusAtendimento];

export const NOMES_STATUS_ATENDIMENTO: Record<StatusAtendimento, string> = {
    recebido: "Recebido",
    em_analise: "Em análise",
    resolvido: "Resolvido",
};

/** Lado da conversa que escreveu a mensagem. */
export const AutorAtendimento = {
    CLIENTE: "cliente",
    SUPORTE: "suporte",
} as const;

export type AutorAtendimento = (typeof AutorAtendimento)[keyof typeof AutorAtendimento];
