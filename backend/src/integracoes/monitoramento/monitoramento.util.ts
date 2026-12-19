import * as Sentry from "@sentry/node";

import { env } from "../../config/env";
import { buscarContexto, type ContextoExecucao } from "../../utils/contexto-execucao";

export type ProcessoMonitorado = "api" | "worker";

let ativo = false;

/**
 * Liga o Sentry quando `SENTRY_DSN` está preenchido; sem ele, as demais funções não fazem nada. Sem integrações de
 * HTTP e sem rastreamento: o evento leva só o erro, o processo e os ids do contexto, nunca corpo, cabeçalho, cookie,
 * URL ou IP (URLs da API e das integrações carregam tokens).
 */
export const iniciar = (processo: ProcessoMonitorado) => {
    if (!env.SENTRY_DSN || ativo) {
        return;
    }

    Sentry.init({
        dsn: env.SENTRY_DSN,
        environment: env.NODE_ENV,
        defaultIntegrations: false,
        integrations: [
            Sentry.onUncaughtExceptionIntegration(),
            Sentry.onUnhandledRejectionIntegration(),
            Sentry.linkedErrorsIntegration(),
        ],
        initialScope: { tags: { processo } },
        beforeBreadcrumb: () => null,
        beforeSend: (evento) => {
            delete evento.request;
            delete evento.user;
            delete evento.server_name;

            return evento;
        },
    });

    ativo = true;
};

const montarTags = (contexto: ContextoExecucao | undefined, extras: Record<string, string | undefined>) => {
    const tags = { ...contexto, ...extras };

    return Object.fromEntries(Object.entries(tags).filter(([, valor]) => valor !== undefined)) as Record<
        string,
        string
    >;
};

/** Envia o erro com os ids do contexto em execução (`request_id`, `job_id`, `empresa_id`...) e as tags extras. */
export const capturarErro = (erro: unknown, extras: Record<string, string | undefined> = {}) => {
    if (!ativo) {
        return;
    }

    Sentry.withScope((escopo) => {
        escopo.setTags(montarTags(buscarContexto(), extras));
        Sentry.captureException(erro);
    });
};

/** Espera os eventos pendentes saírem antes de o processo terminar. */
export const encerrar = async () => {
    if (ativo) {
        await Sentry.close(2000);
    }
};
