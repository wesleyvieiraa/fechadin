/** Conversões enviadas pelo backend às plataformas de anúncio. */
export const EventoConversao = {
    CADASTRO: "cadastro",
    ASSINATURA: "assinatura",
} as const;

export type EventoConversao = (typeof EventoConversao)[keyof typeof EventoConversao];

export const PlataformaAnuncio = {
    META: "meta",
    GOOGLE_ADS: "google_ads",
} as const;

export type PlataformaAnuncio = (typeof PlataformaAnuncio)[keyof typeof PlataformaAnuncio];
