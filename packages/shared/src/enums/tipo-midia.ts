export const TipoMidia = {
    IMAGEM: "imagem",
    PAGINA: "pagina",
    AUDIO: "audio",
    DOCUMENTO: "documento",
    LINK: "link",
} as const;

export type TipoMidia = (typeof TipoMidia)[keyof typeof TipoMidia];
