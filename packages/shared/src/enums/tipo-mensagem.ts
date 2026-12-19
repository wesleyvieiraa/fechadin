export const TipoMensagem = {
    TEXTO: "texto",
    IMAGEM: "imagem",
    AUDIO: "audio",
    DOCUMENTO: "documento",
    NAO_SUPORTADA: "nao_suportada",
} as const;

export type TipoMensagem = (typeof TipoMensagem)[keyof typeof TipoMensagem];
