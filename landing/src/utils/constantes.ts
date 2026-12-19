export const URL_API = process.env.NEXT_PUBLIC_API_URL ?? "";
export const URL_PLATAFORMA = process.env.NEXT_PUBLIC_APP_URL ?? "";
export const URL_SITE = "https://fechadin.com.br";

/** DSN do Sentry da landing; vazio desliga o envio de erros. */
export const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN ?? "";

/** Link de contato do plano Empresarial (`https://wa.me/...` ou `mailto:`); vazio esconde o botão. */
export const URL_CONTATO = process.env.NEXT_PUBLIC_CONTATO_URL ?? "";

/** Maior cota mensal dos planos prontos; acima dela vale o Empresarial. */
export const LIMITE_PLANOS_PRONTOS = 200;

/** IDs de medição; vazio desliga cada ferramenta. Nenhuma carrega antes do consentimento. */
export const GA4_ID = process.env.NEXT_PUBLIC_GA4_ID ?? "";
export const GOOGLE_ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID ?? "";
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "";
