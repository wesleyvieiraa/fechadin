export const LayoutTemplate = {
    MODERNO: "moderno",
    CLASSICO: "classico",
    MINIMALISTA: "minimalista",
    CATALOGO: "catalogo",
} as const;

export type LayoutTemplate = (typeof LayoutTemplate)[keyof typeof LayoutTemplate];
