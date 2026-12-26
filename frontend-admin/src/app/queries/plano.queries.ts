import type { DadosPlano, FiltrosPlanos } from "@fechadin/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as PlanoCrud from "../crud/plano.crud";
import { alertaErroApi } from "../utils/alerts";

export const chavesPlano = {
    todos: ["planos"] as const,
    listas: () => [...chavesPlano.todos, "lista"] as const,
    lista: (filtros: FiltrosPlanos) => [...chavesPlano.listas(), filtros] as const,
    detalhes: () => [...chavesPlano.todos, "detalhe"] as const,
    detalhe: (planoId: string) => [...chavesPlano.detalhes(), planoId] as const,
};

export const useListaPlanos = (filtros: FiltrosPlanos) => {
    return useQuery({
        queryKey: chavesPlano.lista(filtros),
        queryFn: () => PlanoCrud.getLista(filtros),
        placeholderData: keepPreviousData,
    });
};

export const usePlano = (planoId: string) => {
    return useQuery({ queryKey: chavesPlano.detalhe(planoId), queryFn: () => PlanoCrud.get(planoId) });
};

/** Cria o plano ou, com `planoId`, edita o existente. */
export const useSalvarPlano = (planoId?: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (dados: DadosPlano) => (planoId ? PlanoCrud.update(planoId, dados) : PlanoCrud.create(dados)),
        onSuccess: (plano) => {
            // O formulário lê os valores iniciais uma vez só, então o detalhe em cache precisa já estar atualizado.
            queryClient.setQueryData(chavesPlano.detalhe(plano.id), plano);
            // Salvar um plano pode desmarcar o "mais vendido" de outro, que não pode reabrir com o valor antigo.
            queryClient.removeQueries({
                queryKey: chavesPlano.detalhes(),
                predicate: ({ queryKey }) => queryKey[2] !== plano.id,
            });

            return queryClient.invalidateQueries({ queryKey: chavesPlano.listas() });
        },
        onError: alertaErroApi,
    });
};

export const useArquivarPlano = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ planoId, arquivar }: { planoId: string; arquivar: boolean }) =>
            arquivar ? PlanoCrud.arquivar(planoId) : PlanoCrud.desarquivar(planoId),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesPlano.todos }),
        onError: alertaErroApi,
    });
};
