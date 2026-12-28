import type {
    FiltrosFalhas,
    FiltrosGateway,
    FiltrosWebhooks,
    ListaFalhas,
    ListaGateway,
    ListaWebhooks,
    NomeFila,
    ResumoFila,
} from "@fechadin/shared";

import { api } from "./api";

export const getFilas = async () => {
    const resposta = await api.get<ResumoFila[]>("/sistema/filas");

    return resposta.data;
};

export const listFalhas = async (filtros: FiltrosFalhas) => {
    const resposta = await api.post<ListaFalhas>("/sistema/falhas/list", filtros);

    return resposta.data;
};

export const reprocessarFalha = async (fila: NomeFila, jobId: string) => {
    await api.post(`/sistema/falhas/${fila}/${encodeURIComponent(jobId)}/reprocessar`);
};

export const listWebhooks = async (filtros: FiltrosWebhooks) => {
    const resposta = await api.post<ListaWebhooks>("/sistema/webhooks/list", filtros);

    return resposta.data;
};

export const listGateway = async (filtros: FiltrosGateway) => {
    const resposta = await api.post<ListaGateway>("/sistema/gateway/list", filtros);

    return resposta.data;
};

export const reprocessarWebhook = async (eventoWebhookId: string) => {
    await api.post(`/sistema/webhooks/${eventoWebhookId}/reprocessar`);
};
