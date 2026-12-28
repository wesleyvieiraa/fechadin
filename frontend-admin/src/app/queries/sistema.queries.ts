import type { FiltrosFalhas, FiltrosGateway, FiltrosWebhooks, NomeFila } from "@fechadin/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as SistemaCrud from "../crud/sistema.crud";
import { alertaErroApi } from "../utils/alerts";

export const chavesSistema = {
    filas: ["sistema", "filas"] as const,
    falhas: ["sistema", "falhas"] as const,
    webhooks: ["sistema", "webhooks"] as const,
    gateway: ["sistema", "gateway"] as const,
};

export const useResumoFilas = () => {
    return useQuery({ queryKey: chavesSistema.filas, queryFn: SistemaCrud.getFilas });
};

export const useListaFalhas = (filtros: FiltrosFalhas) => {
    return useQuery({
        queryKey: [...chavesSistema.falhas, filtros],
        queryFn: () => SistemaCrud.listFalhas(filtros),
        placeholderData: keepPreviousData,
    });
};

export const useReprocessarFalha = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ fila, job_id }: { fila: NomeFila; job_id: string }) =>
            SistemaCrud.reprocessarFalha(fila, job_id),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: chavesSistema.falhas });
            void queryClient.invalidateQueries({ queryKey: chavesSistema.filas });
        },
        onError: alertaErroApi,
    });
};

export const useListaWebhooks = (filtros: FiltrosWebhooks) => {
    return useQuery({
        queryKey: [...chavesSistema.webhooks, filtros],
        queryFn: () => SistemaCrud.listWebhooks(filtros),
        placeholderData: keepPreviousData,
    });
};

export const useListaGateway = (filtros: FiltrosGateway) => {
    return useQuery({
        queryKey: [...chavesSistema.gateway, filtros],
        queryFn: () => SistemaCrud.listGateway(filtros),
        placeholderData: keepPreviousData,
    });
};

export const useReprocessarWebhook = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: SistemaCrud.reprocessarWebhook,
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: chavesSistema.webhooks });
            void queryClient.invalidateQueries({ queryKey: chavesSistema.filas });
        },
        onError: alertaErroApi,
    });
};
