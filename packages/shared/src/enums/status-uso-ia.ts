export const StatusUsoIa = {
    SUCESSO: "sucesso",
    SUCESSO_FALLBACK: "sucesso_fallback",
    ERRO: "erro",
} as const;

export type StatusUsoIa = (typeof StatusUsoIa)[keyof typeof StatusUsoIa];
