import { mascararUrl } from "@fechadin/shared";

import { SENTRY_DSN } from "./constantes";

/** Categorias de breadcrumb descartadas: o console e os campos do cadastro podem ter dados pessoais. */
const CATEGORIAS_DESCARTADAS = ["console", "ui.input"];

const mascarar = (valor: unknown) => {
    return typeof valor === "string" ? mascararUrl(new URL(valor, window.location.origin).href) : valor;
};

/**
 * Liga o Sentry no navegador quando o DSN está preenchido; sem usuário, sem cabeçalhos e com os endereços sem query
 * (a origem da campanha vem na query). Sem DSN, o pacote nem é baixado.
 */
export const iniciarMonitoramento = async () => {
    if (!SENTRY_DSN) {
        return;
    }

    const Sentry = await import("@sentry/browser");

    if (Sentry.isInitialized()) {
        return;
    }

    Sentry.init({
        dsn: SENTRY_DSN,
        environment: process.env.NODE_ENV,
        beforeBreadcrumb: (breadcrumb) => {
            if (CATEGORIAS_DESCARTADAS.includes(breadcrumb.category ?? "")) {
                return null;
            }

            if (breadcrumb.data) {
                breadcrumb.data = {
                    ...breadcrumb.data,
                    url: mascarar(breadcrumb.data.url),
                    from: mascarar(breadcrumb.data.from),
                    to: mascarar(breadcrumb.data.to),
                };
            }

            return breadcrumb;
        },
        beforeSend: (evento) => {
            delete evento.user;

            if (evento.request) {
                evento.request = { url: mascarar(evento.request.url) as string | undefined };
            }

            return evento;
        },
    });
};
