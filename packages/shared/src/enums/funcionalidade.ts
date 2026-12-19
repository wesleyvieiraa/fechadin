/** Módulos que um plano libera ou não. */
export const ChaveFuncionalidade = {
    TEMPLATE_PERSONALIZADO: "template_personalizado",
    LINK_APROVACAO: "link_aprovacao",
    LINK_PAGAMENTO: "link_pagamento",
    CATALOGO_IA: "catalogo_ia",
    FOLLOW_UP: "follow_up",
    SEM_MARCA_DAGUA: "sem_marca_dagua",
} as const;

export type ChaveFuncionalidade = (typeof ChaveFuncionalidade)[keyof typeof ChaveFuncionalidade];

/** Cotas numéricas de um plano. */
export const LimiteFuncionalidade = {
    ORCAMENTOS_POR_DIA: "orcamentos_por_dia",
    ORCAMENTOS_POR_MES: "orcamentos_por_mes",
} as const;

export type LimiteFuncionalidade = (typeof LimiteFuncionalidade)[keyof typeof LimiteFuncionalidade];

export const NOMES_FUNCIONALIDADE: Record<ChaveFuncionalidade | LimiteFuncionalidade, string> = {
    template_personalizado: "Template próprio",
    link_aprovacao: "Link de aprovação",
    link_pagamento: "Link de pagamento",
    catalogo_ia: "Catálogo com IA",
    follow_up: "Follow-up",
    sem_marca_dagua: "Sem marca d'água",
    orcamentos_por_dia: "Orçamentos por dia",
    orcamentos_por_mes: "Orçamentos por mês",
};
