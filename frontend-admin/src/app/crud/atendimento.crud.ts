import type {
    AtendimentoAdmin,
    DadosRespostaAtendimento,
    DadosStatusAtendimento,
    FiltrosAtendimentosAdmin,
    ListaAtendimentosAdmin,
} from "@fechadin/shared";

import { api } from "./api";

export const list = async (filtros: FiltrosAtendimentosAdmin) => {
    const resposta = await api.post<ListaAtendimentosAdmin>("/atendimentos/list", filtros);

    return resposta.data;
};

export const get = async (atendimentoId: string) => {
    const resposta = await api.get<AtendimentoAdmin>(`/atendimentos/${atendimentoId}`);

    return resposta.data;
};

export const update = async (atendimentoId: string, dados: DadosStatusAtendimento) => {
    const resposta = await api.patch<AtendimentoAdmin>(`/atendimentos/${atendimentoId}`, dados);

    return resposta.data;
};

export const responder = async (atendimentoId: string, dados: DadosRespostaAtendimento) => {
    const resposta = await api.post<AtendimentoAdmin>(`/atendimentos/${atendimentoId}/mensagens`, dados);

    return resposta.data;
};
