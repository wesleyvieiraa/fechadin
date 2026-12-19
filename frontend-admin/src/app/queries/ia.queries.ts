import type { DadosModeloIa, DadosPromptIa, DadosTarefaIa, FiltrosCustosIa, TarefaIa } from "@fechadin/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as IaCrud from "../crud/ia.crud";
import { alertaErroApi } from "../utils/alerts";

export const chavesIa = {
    todos: ["ia"] as const,
    modelos: () => [...chavesIa.todos, "modelos"] as const,
    tarefas: () => [...chavesIa.todos, "tarefas"] as const,
    prompts: (tarefa: TarefaIa) => [...chavesIa.todos, "prompts", tarefa] as const,
    cambio: () => [...chavesIa.todos, "cambio"] as const,
    alertas: () => [...chavesIa.todos, "alertas"] as const,
    custos: (filtros: FiltrosCustosIa) => [...chavesIa.todos, "custos", filtros] as const,
};

export const useModelosIa = () => useQuery({ queryKey: chavesIa.modelos(), queryFn: IaCrud.getModelos });

export const useTarefasIa = () => useQuery({ queryKey: chavesIa.tarefas(), queryFn: IaCrud.getTarefas });

export const usePromptsIa = (tarefa: TarefaIa) => {
    return useQuery({ queryKey: chavesIa.prompts(tarefa), queryFn: () => IaCrud.getPrompts(tarefa) });
};

export const useCambioIa = () => useQuery({ queryKey: chavesIa.cambio(), queryFn: IaCrud.getCambio });

export const useCustosIa = (filtros: FiltrosCustosIa) => {
    return useQuery({
        queryKey: chavesIa.custos(filtros),
        queryFn: () => IaCrud.getCustos(filtros),
        placeholderData: keepPreviousData,
    });
};

/** Cria o modelo ou, com `modeloId`, edita o existente. O erro fica com quem chama, para mostrar no modal. */
export const useSalvarModeloIa = (modeloId?: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (dados: DadosModeloIa) =>
            modeloId ? IaCrud.updateModelo(modeloId, dados) : IaCrud.createModelo(dados),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesIa.todos }),
    });
};

/** O erro fica com quem chama, para mostrar no modal. */
export const useSalvarTarefaIa = (tarefa: TarefaIa) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (dados: DadosTarefaIa) => IaCrud.updateTarefa(tarefa, dados),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesIa.todos }),
    });
};

export const useCriarPromptIa = (tarefa: TarefaIa) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (dados: DadosPromptIa) => IaCrud.createPrompt(tarefa, dados),
        onSuccess: (prompts) => queryClient.setQueryData(chavesIa.prompts(tarefa), prompts),
        onError: alertaErroApi,
    });
};

export const useAtivarPromptIa = (tarefa: TarefaIa) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (versao: number) => IaCrud.ativarPrompt(tarefa, versao),
        onSuccess: (prompts) => {
            queryClient.setQueryData(chavesIa.prompts(tarefa), prompts);

            return queryClient.invalidateQueries({ queryKey: chavesIa.tarefas() });
        },
        onError: alertaErroApi,
    });
};

export const useSalvarCambioIa = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: IaCrud.updateCambio,
        onSuccess: (cambio) => queryClient.setQueryData(chavesIa.cambio(), cambio),
        onError: alertaErroApi,
    });
};

export const useLimitesAlertaIa = () => {
    return useQuery({ queryKey: chavesIa.alertas(), queryFn: IaCrud.getLimitesAlerta });
};

export const useSalvarLimitesAlertaIa = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: IaCrud.updateLimitesAlerta,
        onSuccess: (limites) => queryClient.setQueryData(chavesIa.alertas(), limites),
        onError: alertaErroApi,
    });
};
