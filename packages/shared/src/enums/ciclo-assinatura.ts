export const CicloAssinatura = {
    MENSAL: "mensal",
    ANUAL: "anual",
} as const;

export type CicloAssinatura = (typeof CicloAssinatura)[keyof typeof CicloAssinatura];

export const NOMES_CICLO_ASSINATURA: Record<CicloAssinatura, string> = {
    mensal: "Mensal",
    anual: "Anual",
};
