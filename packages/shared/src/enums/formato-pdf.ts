/** Folhas em que o mesmo orçamento é impresso. */
export const FormatoPdf = {
    CELULAR: "celular",
    A4: "a4",
} as const;

export type FormatoPdf = (typeof FormatoPdf)[keyof typeof FormatoPdf];
