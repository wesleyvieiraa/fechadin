import { mascararUrl } from "@fechadin/shared";
import * as Sentry from "@sentry/react";

import { Constants } from "./Constants";

/** Categorias de breadcrumb descartadas: o console e os campos digitados podem ter dados pessoais. */
const CATEGORIAS_DESCARTADAS = ["console", "ui.input"];

/** Endereço absoluto ou relativo (rotas do React Router) sem query, âncora, tokens e ids. */
const mascarar = (valor: unknown) =>
    typeof valor === "string" ? mascararUrl(new URL(valor, window.location.origin).href) : valor;

/**
 * Liga o Sentry quando o DSN está preenchido. Nenhum dado pessoal sai: sem usuário, sem cabeçalhos e com os endereços
 * mascarados no evento e nos breadcrumbs.
 */
export const iniciarMonitoramento = () => {
    if (!Constants.sentryDsn) {
        return;
    }

    Sentry.init({
        dsn: Constants.sentryDsn,
        environment: Constants.ambiente,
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

/** Repassa ao Sentry os erros que o React capturou na renderização. */
export const tratarErroReact = Sentry.reactErrorHandler();

/** Marca os próximos erros com a empresa da sessão; `null` ao sair. */
export const definirEmpresaMonitorada = (empresaId: string | null) => {
    Sentry.setTag("empresa_id", empresaId ?? undefined);
};
