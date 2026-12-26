import type { Atendimento, DadosMensagemAtendimento, FiltrosAtendimentos } from "@fechadin/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as AtendimentoCrud from "../crud/atendimento.crud";

export const chavesAtendimento = {
    todos: ["atendimentos"] as const,
    listas: () => [...chavesAtendimento.todos, "lista"] as const,
    lista: (filtros: FiltrosAtendimentos) => [...chavesAtendimento.listas(), filtros] as const,
    resumo: () => [...chavesAtendimento.todos, "resumo"] as const,
    detalhe: (atendimentoId: string) => [...chavesAtendimento.todos, "detalhe", atendimentoId] as const,
};

/** Menor que a validade das URLs dos anexos, que vencem com a tela aberta. */
const INTERVALO_RENOVACAO_ANEXOS_MS = 10 * 60 * 1000;

export const useListaAtendimentos = (filtros: FiltrosAtendimentos) => {
    return useQuery({
        queryKey: chavesAtendimento.lista(filtros),
        queryFn: () => AtendimentoCrud.getLista(filtros),
        placeholderData: keepPreviousData,
    });
};

export const useResumoAtendimentos = () => {
    return useQuery({ queryKey: chavesAtendimento.resumo(), queryFn: AtendimentoCrud.getResumo });
};

export const useAtendimento = (atendimentoId: string) => {
    return useQuery({
        queryKey: chavesAtendimento.detalhe(atendimentoId),
        queryFn: () => AtendimentoCrud.get(atendimentoId),
        refetchInterval: INTERVALO_RENOVACAO_ANEXOS_MS,
    });
};

/** Guarda o atendimento devolvido pela API e atualiza as listas. */
const useGuardarAtendimento = () => {
    const queryClient = useQueryClient();

    return (atendimento: Atendimento) => {
        queryClient.setQueryData(chavesAtendimento.detalhe(atendimento.id), atendimento);
        void queryClient.invalidateQueries({ queryKey: chavesAtendimento.listas() });
    };
};

export const useAbrirAtendimento = () => {
    return useMutation({ mutationFn: AtendimentoCrud.create, onSuccess: useGuardarAtendimento() });
};

export const useResponderAtendimento = (atendimentoId: string) => {
    return useMutation({
        mutationFn: (dados: DadosMensagemAtendimento) => AtendimentoCrud.responder(atendimentoId, dados),
        onSuccess: useGuardarAtendimento(),
    });
};

export const useMarcarAtendimentoLido = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: AtendimentoCrud.marcarLido,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesAtendimento.todos }),
    });
};
