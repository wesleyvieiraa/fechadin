import type { DadosCliente, FiltrosClientes } from "@fechadin/shared";
import { keepPreviousData, skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as ClienteCrud from "../crud/cliente.crud";
import { chavesOrcamento } from "./orcamento.queries";

/** Começam pela chave dos orçamentos: os números do cliente mudam junto com eles. */
const chavesCliente = {
    todos: [...chavesOrcamento.todos, "clientes"] as const,
    listas: () => [...chavesCliente.todos, "lista"] as const,
    lista: (filtros: FiltrosClientes) => [...chavesCliente.listas(), filtros] as const,
    detalhe: (clienteId: string | null) => [...chavesCliente.todos, "detalhe", clienteId] as const,
};

export const useListaClientes = (filtros: FiltrosClientes) => {
    return useQuery({
        queryKey: chavesCliente.lista(filtros),
        queryFn: () => ClienteCrud.getLista(filtros),
        placeholderData: keepPreviousData,
    });
};

/** Com `null`, não busca nada. */
export const useCliente = (clienteId: string | null) => {
    return useQuery({
        queryKey: chavesCliente.detalhe(clienteId),
        queryFn: clienteId ? () => ClienteCrud.get(clienteId) : skipToken,
    });
};

/** Sem `clienteId`, cadastra; com ele, edita. */
export const useSalvarCliente = (clienteId?: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (dados: DadosCliente) =>
            clienteId ? ClienteCrud.update(clienteId, dados) : ClienteCrud.create(dados),
        onSuccess: (cliente) => {
            queryClient.setQueryData(chavesCliente.detalhe(cliente.id), cliente);
            void queryClient.invalidateQueries({ queryKey: chavesCliente.listas() });
        },
    });
};

/** O detalhe do cliente não é buscado de novo: ele não existe mais. */
export const useExcluirCliente = (clienteId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: () => ClienteCrud.destroy(clienteId),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: chavesCliente.listas() });
            void queryClient.invalidateQueries({ queryKey: chavesOrcamento.detalhes() });
        },
    });
};
