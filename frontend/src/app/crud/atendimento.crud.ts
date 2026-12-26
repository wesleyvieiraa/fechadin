import type {
    Atendimento,
    ContagemAtendimentos,
    DadosAtendimento,
    DadosMensagemAtendimento,
    FiltrosAtendimentos,
    PaginaResultado,
    ResumoAtendimento,
} from "@fechadin/shared";

import { api } from "./api";

export const getLista = async (filtros: FiltrosAtendimentos) => {
    const resposta = await api.post<PaginaResultado<ResumoAtendimento>>("/atendimentos/list", filtros);

    return resposta.data;
};

export const getResumo = async () => {
    const resposta = await api.get<ContagemAtendimentos>("/atendimentos/resumo");

    return resposta.data;
};

export const get = async (atendimentoId: string) => {
    const resposta = await api.get<Atendimento>(`/atendimentos/${atendimentoId}`);

    return resposta.data;
};

export const create = async (dados: DadosAtendimento) => {
    const resposta = await api.post<Atendimento>("/atendimentos", dados);

    return resposta.data;
};

export const responder = async (atendimentoId: string, dados: DadosMensagemAtendimento) => {
    const resposta = await api.post<Atendimento>(`/atendimentos/${atendimentoId}/mensagens`, dados);

    return resposta.data;
};

export const marcarLido = async (atendimentoId: string) => {
    await api.post(`/atendimentos/${atendimentoId}/marcar-lido`);
};
