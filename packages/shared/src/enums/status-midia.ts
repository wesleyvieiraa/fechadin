export const StatusMidia = {
    PENDENTE: "pendente",
    PRONTA: "pronta",
    FALHOU: "falhou",
} as const;

export type StatusMidia = (typeof StatusMidia)[keyof typeof StatusMidia];
