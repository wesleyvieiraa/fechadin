import type {
    AtendimentoAdmin,
    DadosRespostaAtendimento,
    FiltrosAtendimentosAdmin,
    StatusAtendimento,
} from "@fechadin/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as AtendimentoCrud from "../crud/atendimento.crud";
import { alertaErroApi } from "../utils/alerts";

export const chavesAtendimento = {
    todos: ["atendimentos"] as const,
    listas: () => [...chavesAtendimento.todos, "lista"] as const,
    lista: (filtros: FiltrosAtendimentosAdmin) => [...chavesAtendimento.listas(), filtros] as const,
    detalhe: (atendimentoId: string) => [...chavesAtendimento.todos, "detalhe", atendimentoId] as const,
};

/** Menor que a validade das URLs dos anexos, que vencem com a tela aberta. */
const INTERVALO_RENOVACAO_ANEXOS_MS = 10 * 60 * 1000;

export const useListaAtendimentos = (filtros: FiltrosAtendimentosAdmin) => {
    return useQuery({
        queryKey: chavesAtendimento.lista(filtros),
        queryFn: () => AtendimentoCrud.list(filtros),
        placeholderData: keepPreviousData,
    });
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

    return (atendimento: AtendimentoAdmin) => {
        queryClient.setQueryData(chavesAtendimento.detalhe(atendimento.id), atendimento);
        void queryClient.invalidateQueries({ queryKey: chavesAtendimento.listas() });
    };
};

export const useMudarStatusAtendimento = (atendimentoId: string) => {
    return useMutation({
        mutationFn: (status: StatusAtendimento) => AtendimentoCrud.update(atendimentoId, { status }),
        onSuccess: useGuardarAtendimento(),
        onError: alertaErroApi,
    });
};

export const useResponderAtendimento = (atendimentoId: string) => {
    return useMutation({
        mutationFn: (dados: DadosRespostaAtendimento) => AtendimentoCrud.responder(atendimentoId, dados),
        onSuccess: useGuardarAtendimento(),
    });
};
