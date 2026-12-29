import type { FiltrosTransferencias } from "@fechadin/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as RecebimentoCrud from "../crud/recebimento.crud";

export const chavesRecebimento = {
    todos: ["recebimentos"] as const,
    detalhe: () => [...chavesRecebimento.todos, "detalhe"] as const,
    costume: () => [...chavesRecebimento.todos, "costume"] as const,
    transferencias: () => [...chavesRecebimento.todos, "transferencias"] as const,
    listaTransferencias: (filtros: FiltrosTransferencias) => [...chavesRecebimento.transferencias(), filtros] as const,
};

/** Consulta a situação e o saldo no provedor, então busca de novo a cada abertura da tela. */
export const useRecebimento = () => {
    return useQuery({
        queryKey: chavesRecebimento.detalhe(),
        queryFn: RecebimentoCrud.get,
        refetchOnMount: "always",
        refetchOnWindowFocus: "always",
    });
};

/** Muda a cada orçamento criado, inclusive pelo WhatsApp: não reaproveita o de outra abertura. */
export const useCostumePagamento = () => {
    return useQuery({
        queryKey: chavesRecebimento.costume(),
        queryFn: RecebimentoCrud.getCostume,
        gcTime: 0,
        staleTime: Infinity,
    });
};

export const useTransferencias = (filtros: FiltrosTransferencias) => {
    return useQuery({
        queryKey: chavesRecebimento.listaTransferencias(filtros),
        queryFn: () => RecebimentoCrud.getTransferencias(filtros),
        placeholderData: keepPreviousData,
    });
};

export const useAtivarRecebimento = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: RecebimentoCrud.ativar,
        onSuccess: (recebimento) => queryClient.setQueryData(chavesRecebimento.detalhe(), recebimento),
    });
};

export const useTransferir = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: RecebimentoCrud.transferir,
        onSuccess: (recebimento) => queryClient.setQueryData(chavesRecebimento.detalhe(), recebimento),
        onSettled: () => queryClient.invalidateQueries({ queryKey: chavesRecebimento.transferencias() }),
    });
};
