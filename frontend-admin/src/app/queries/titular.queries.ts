import type { FiltrosPedidosTitular } from "@fechadin/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as TitularCrud from "../crud/titular.crud";

export const chavesTitular = {
    pedidos: ["titulares", "pedidos"] as const,
    listaPedidos: (filtros: FiltrosPedidosTitular) => [...chavesTitular.pedidos, filtros] as const,
};

/** Busca sob demanda: cada envio do formulário procura de novo, sem guardar resultado em cache. */
export const useBuscarTitular = () => useMutation({ mutationFn: TitularCrud.buscarTitular });

export const useListaPedidosTitular = (filtros: FiltrosPedidosTitular) => {
    return useQuery({
        queryKey: chavesTitular.listaPedidos(filtros),
        queryFn: () => TitularCrud.listPedidos(filtros),
        placeholderData: keepPreviousData,
    });
};

export const useEncaminharPedido = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: TitularCrud.storePedido,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesTitular.pedidos }),
    });
};
