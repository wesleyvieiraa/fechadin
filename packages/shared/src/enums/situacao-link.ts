/** O que o link público de uma versão mostra. */
export const SituacaoLink = {
    DISPONIVEL: "disponivel",
    /** Existe uma versão mais nova do orçamento. */
    ATUALIZADO: "atualizado",
    VENCIDO: "vencido",
} as const;

export type SituacaoLink = (typeof SituacaoLink)[keyof typeof SituacaoLink];
