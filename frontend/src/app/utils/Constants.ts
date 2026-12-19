export const Constants = {
    urlApi: import.meta.env.VITE_API_URL as string,
    baseUrl: `${import.meta.env.VITE_API_URL}/web`,
    urlPublica: `${import.meta.env.VITE_API_URL}/publico`,
    urlLanding: import.meta.env.VITE_LANDING_URL as string,
    urlCadastro: `${import.meta.env.VITE_LANDING_URL}/cadastro/`,
    /** Vazio desliga o envio de erros ao Sentry. */
    sentryDsn: (import.meta.env.VITE_SENTRY_DSN as string | undefined) ?? "",
    ambiente: import.meta.env.MODE,
};

/** No fim do link público, abre a página sem registrar a visita nem aceitar resposta. */
export const ANCORA_PREVIA = "#previa";
