import type {
    CambioIa,
    DadosCambioIa,
    DadosModeloIa,
    DadosPromptIa,
    DadosTarefaIa,
    FiltrosCustosIa,
    LimitesAlertaIa,
    ModeloIa,
    PromptIa,
    RelatorioCustosIa,
    TarefaIa,
    TarefaIaConfigurada,
} from "@fechadin/shared";

import { api } from "./api";

export const getModelos = async () => {
    const resposta = await api.get<ModeloIa[]>("/ia/modelos");

    return resposta.data;
};

export const createModelo = async (dados: DadosModeloIa) => {
    const resposta = await api.post<ModeloIa>("/ia/modelos", dados);

    return resposta.data;
};

export const updateModelo = async (modeloId: string, dados: DadosModeloIa) => {
    const resposta = await api.patch<ModeloIa>(`/ia/modelos/${modeloId}`, dados);

    return resposta.data;
};

export const getTarefas = async () => {
    const resposta = await api.get<TarefaIaConfigurada[]>("/ia/tarefas");

    return resposta.data;
};

export const updateTarefa = async (tarefa: TarefaIa, dados: DadosTarefaIa) => {
    const resposta = await api.patch<TarefaIaConfigurada>(`/ia/tarefas/${tarefa}`, dados);

    return resposta.data;
};

export const getPrompts = async (tarefa: TarefaIa) => {
    const resposta = await api.get<PromptIa[]>(`/ia/tarefas/${tarefa}/prompts`);

    return resposta.data;
};

export const createPrompt = async (tarefa: TarefaIa, dados: DadosPromptIa) => {
    const resposta = await api.post<PromptIa[]>(`/ia/tarefas/${tarefa}/prompts`, dados);

    return resposta.data;
};

export const ativarPrompt = async (tarefa: TarefaIa, versao: number) => {
    const resposta = await api.post<PromptIa[]>(`/ia/tarefas/${tarefa}/prompts/${versao}/ativar`);

    return resposta.data;
};

export const getCambio = async () => {
    const resposta = await api.get<CambioIa>("/ia/cambio");

    return resposta.data;
};

export const updateCambio = async (dados: DadosCambioIa) => {
    const resposta = await api.patch<CambioIa>("/ia/cambio", dados);

    return resposta.data;
};

export const getCustos = async (filtros: FiltrosCustosIa) => {
    const resposta = await api.post<RelatorioCustosIa>("/ia/custos", filtros);

    return resposta.data;
};

export const getLimitesAlerta = async () => {
    const resposta = await api.get<LimitesAlertaIa>("/ia/alertas");

    return resposta.data;
};

export const updateLimitesAlerta = async (dados: LimitesAlertaIa) => {
    const resposta = await api.patch<LimitesAlertaIa>("/ia/alertas", dados);

    return resposta.data;
};
