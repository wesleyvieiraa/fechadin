/** Fora dos schemas para a landing ler a origem da visita sem carregar o Zod. */
export const CAMPOS_UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;

export type OrigemCadastro = Partial<Record<(typeof CAMPOS_UTM)[number], string>>;

/** Identificadores de clique dos anúncios (Google Ads e Meta) que a visita trouxe. */
export const CAMPOS_CLIQUE_ANUNCIO = ["gclid", "gbraid", "wbraid", "fbc", "fbp"] as const;
