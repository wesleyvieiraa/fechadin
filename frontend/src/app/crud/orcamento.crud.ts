import type { DadosOrcamento, FiltrosOrcamentos, ListaOrcamentos, Orcamento } from "@fechadin/shared";

import { api } from "./api";

export const getLista = async (filtros: FiltrosOrcamentos) => {
    const resposta = await api.post<ListaOrcamentos>("/orcamentos/list", filtros);

    return resposta.data;
};

export const get = async (orcamentoId: string) => {
    const resposta = await api.get<Orcamento>(`/orcamentos/${orcamentoId}`);

    return resposta.data;
};

export const create = async (dados: DadosOrcamento) => {
    const resposta = await api.post<Orcamento>("/orcamentos", dados);

    return resposta.data;
};

export const update = async (orcamentoId: string, dados: DadosOrcamento) => {
    const resposta = await api.patch<Orcamento>(`/orcamentos/${orcamentoId}`, dados);

    return resposta.data;
};

export const gerarPdf = async (orcamentoId: string) => {
    const resposta = await api.post<Orcamento>(`/orcamentos/${orcamentoId}/gerar-pdf`);

    return resposta.data;
};

export const enviar = async (orcamentoId: string) => {
    const resposta = await api.post<Orcamento>(`/orcamentos/${orcamentoId}/enviar`);

    return resposta.data;
};
