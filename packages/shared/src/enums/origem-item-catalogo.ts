/** Por onde o item entrou no catálogo; só informativo. */
export const OrigemItemCatalogo = {
    TELA: "tela",
    IMPORTACAO: "importacao",
    CONVERSA: "conversa",
} as const;

export type OrigemItemCatalogo = (typeof OrigemItemCatalogo)[keyof typeof OrigemItemCatalogo];
