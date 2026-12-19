import {
    type EstadoEventoWebhook,
    type EventoWebhook,
    type FiltrosWebhooks,
    type ListaWebhooks,
    SITUACOES_WEBHOOK,
    type SituacaoWebhook,
} from "@fechadin/shared";
import { and, asc, desc, eq, isNotNull, isNull, or, type SQL, sql } from "drizzle-orm";

import { db } from "../../db/conexao";
import { eventosWebhook } from "../../db/schema";
import { filaPagamentos } from "../../filas/filas";
import { ErroApi } from "../../utils/erros";
import { contemTexto, paginar } from "../../utils/paginacao";
import { enfileirarPagamento, montarIdJobPagamento } from "../assinaturas/assinaturas.jobs";

const CONDICOES: Record<SituacaoWebhook, SQL | undefined> = {
    todos: undefined,
    processados: isNotNull(eventosWebhook.processado_em),
    nao_processados: isNull(eventosWebhook.processado_em),
};

const COLUNAS_ORDENACAO = { recebido_em: eventosWebhook.criado_em };

/** Tipo do aviso no formato de cada provedor (`event` no Asaas). */
const montarTipo = () =>
    sql<string | null>`coalesce(${eventosWebhook.conteudo}->>'event', ${eventosWebhook.conteudo}->>'type')`;

/** Estado do job do aviso ainda não processado; o motivo vem só na falha. */
const consultarJob = async (eventoWebhookId: string) => {
    const job = await filaPagamentos.getJob(montarIdJobPagamento(eventoWebhookId));
    const estadoJob = job ? await job.getState() : null;

    if (!job || estadoJob === "unknown" || estadoJob === "completed") {
        return { job: null, estado: "sem_job" as const, motivo: null };
    }

    if (estadoJob === "failed") {
        return { job, estado: "falhou" as const, motivo: job.failedReason ?? null };
    }

    return { job, estado: "na_fila" as const, motivo: null };
};

const resumir = async (): Promise<Record<SituacaoWebhook, number>> => {
    const [contagens] = await db
        .select(
            Object.fromEntries(
                SITUACOES_WEBHOOK.map((situacao) => [
                    situacao,
                    sql<number>`count(*) filter (where ${CONDICOES[situacao] ?? sql`true`})`.mapWith(Number),
                ]),
            ) as Record<SituacaoWebhook, SQL<number>>,
        )
        .from(eventosWebhook);

    return contagens as Record<SituacaoWebhook, number>;
};

/** Avisos recebidos dos provedores, com o estado do job de cada um que ainda não foi processado. */
export const listar = async (filtros: FiltrosWebhooks): Promise<ListaWebhooks> => {
    const ordenar = filtros.direcao === "asc" ? asc : desc;
    const tipo = montarTipo();
    const consulta = db
        .select({
            id: eventosWebhook.id,
            provedor: eventosWebhook.provedor,
            evento_id: eventosWebhook.evento_id,
            tipo,
            recebido_em: eventosWebhook.criado_em,
            processado_em: eventosWebhook.processado_em,
            conteudo: eventosWebhook.conteudo,
        })
        .from(eventosWebhook)
        .where(
            and(
                CONDICOES[filtros.situacao],
                or(
                    contemTexto(tipo, filtros.busca),
                    contemTexto(eventosWebhook.evento_id, filtros.busca),
                    contemTexto(eventosWebhook.provedor, filtros.busca),
                ),
            ),
        )
        .orderBy(ordenar(COLUNAS_ORDENACAO[filtros.ordenar_por]), ordenar(eventosWebhook.id))
        .$dynamic();

    const [pagina, contagens] = await Promise.all([paginar(consulta, filtros), resumir()]);

    const data = await Promise.all(
        pagina.data.map(async (evento): Promise<EventoWebhook> => {
            const { estado, motivo } = evento.processado_em
                ? { estado: "processado" as EstadoEventoWebhook, motivo: null }
                : await consultarJob(evento.id);

            return {
                ...evento,
                estado,
                motivo_falha: motivo,
                recebido_em: evento.recebido_em.toISOString(),
                processado_em: evento.processado_em?.toISOString() ?? null,
            };
        }),
    );

    return { ...pagina, data, contagens };
};

/**
 * Tenta de novo o job do aviso que falhou, ou cria outro quando ele não existe mais.
 * Lança 404 sem o aviso e 422 quando ele já foi processado ou ainda está na fila.
 */
export const reprocessar = async (eventoWebhookId: string) => {
    const [evento] = await db
        .select({ processado_em: eventosWebhook.processado_em })
        .from(eventosWebhook)
        .where(eq(eventosWebhook.id, eventoWebhookId));

    if (!evento) {
        throw new ErroApi(404, "Aviso não encontrado.");
    }

    if (evento.processado_em) {
        throw new ErroApi(422, "Este aviso já foi processado.");
    }

    const { job, estado } = await consultarJob(eventoWebhookId);

    if (estado === "na_fila") {
        throw new ErroApi(422, "Este aviso já está na fila.");
    }

    if (job) {
        await job.retry("failed");
    } else {
        await enfileirarPagamento(eventoWebhookId);
    }
};
