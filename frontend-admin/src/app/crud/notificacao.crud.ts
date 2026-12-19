import type { CaixaNotificacoesAdmin, LinkTelegram, SituacaoTelegram } from "@fechadin/shared";

import { api } from "./api";

export const list = async () => {
    const resposta = await api.get<CaixaNotificacoesAdmin>("/notificacoes");

    return resposta.data;
};

export const marcarLida = async (notificacaoId: string) => {
    const resposta = await api.post<CaixaNotificacoesAdmin>(`/notificacoes/${notificacaoId}/lida`);

    return resposta.data;
};

export const marcarTodasLidas = async () => {
    const resposta = await api.post<CaixaNotificacoesAdmin>("/notificacoes/lidas");

    return resposta.data;
};

export const getTelegram = async () => {
    const resposta = await api.get<SituacaoTelegram>("/telegram");

    return resposta.data;
};

export const vincularTelegram = async () => {
    const resposta = await api.post<LinkTelegram>("/telegram/vincular");

    return resposta.data;
};

export const confirmarTelegram = async () => {
    const resposta = await api.post<SituacaoTelegram>("/telegram/confirmar");

    return resposta.data;
};

export const testarTelegram = async () => {
    await api.post("/telegram/testar");
};

export const destroyTelegram = async () => {
    const resposta = await api.delete<SituacaoTelegram>("/telegram");

    return resposta.data;
};
