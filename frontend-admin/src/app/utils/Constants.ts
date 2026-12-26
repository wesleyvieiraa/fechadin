export const Constants = {
    urlApi: import.meta.env.VITE_API_URL,
    baseUrl: `${import.meta.env.VITE_API_URL}/admin`,
    urlSite: "https://fechadin.com.br",
    /** Vazio desliga o envio de erros ao Sentry. */
    sentryDsn: (import.meta.env.VITE_SENTRY_DSN as string | undefined) ?? "",
    ambiente: import.meta.env.MODE,
};
