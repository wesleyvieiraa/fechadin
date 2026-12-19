export const DirecaoMensagem = {
    ENTRADA: "entrada",
    SAIDA: "saida",
} as const;

export type DirecaoMensagem = (typeof DirecaoMensagem)[keyof typeof DirecaoMensagem];
