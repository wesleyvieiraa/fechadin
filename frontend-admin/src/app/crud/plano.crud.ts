import type { DadosPlano, FiltrosPlanos, PaginaResultado, Plano, PlanoDetalhado } from "@fechadin/shared";

import { api } from "./api";

export const getLista = async (filtros: FiltrosPlanos) => {
    const resposta = await api.post<PaginaResultado<Plano>>("/planos/list", filtros);

    return resposta.data;
};

export const get = async (planoId: string) => {
    const resposta = await api.get<PlanoDetalhado>(`/planos/${planoId}`);

    return resposta.data;
};

export const create = async (dados: DadosPlano) => {
    const resposta = await api.post<PlanoDetalhado>("/planos", dados);

    return resposta.data;
};

export const update = async (planoId: string, dados: DadosPlano) => {
    const resposta = await api.patch<PlanoDetalhado>(`/planos/${planoId}`, dados);

    return resposta.data;
};

export const arquivar = async (planoId: string) => {
    await api.post(`/planos/${planoId}/arquivar`);
};

export const desarquivar = async (planoId: string) => {
    await api.post(`/planos/${planoId}/desarquivar`);
};
