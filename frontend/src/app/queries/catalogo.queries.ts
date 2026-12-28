import type { DadosImportacaoCatalogo, DadosItemCatalogo, FiltrosCatalogo } from "@fechadin/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as CatalogoCrud from "../crud/catalogo.crud";

export const chavesCatalogo = {
    todos: ["catalogo"] as const,
    lista: (filtros: FiltrosCatalogo) => [...chavesCatalogo.todos, "lista", filtros] as const,
};

export const useListaCatalogo = (filtros: FiltrosCatalogo) => {
    return useQuery({
        queryKey: chavesCatalogo.lista(filtros),
        queryFn: () => CatalogoCrud.getLista(filtros),
        placeholderData: keepPreviousData,
    });
};

/** Sem `itemId`, cadastra; com ele, edita. */
export const useSalvarItemCatalogo = (itemId?: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (dados: DadosItemCatalogo) =>
            itemId ? CatalogoCrud.update(itemId, dados) : CatalogoCrud.create(dados),
        onSuccess: () => void queryClient.invalidateQueries({ queryKey: chavesCatalogo.todos }),
    });
};

export const useExcluirItemCatalogo = (itemId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: () => CatalogoCrud.destroy(itemId),
        onSuccess: () => void queryClient.invalidateQueries({ queryKey: chavesCatalogo.todos }),
    });
};

/** Só lê o arquivo: nada muda no catálogo. */
export const useLerTabela = () => useMutation({ mutationFn: (arquivo: File) => CatalogoCrud.lerTabela(arquivo) });

export const useImportarCatalogo = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (dados: DadosImportacaoCatalogo) => CatalogoCrud.importar(dados),
        onSuccess: () => void queryClient.invalidateQueries({ queryKey: chavesCatalogo.todos }),
    });
};
