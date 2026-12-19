import type { DadosCupom, DadosEdicaoCupom, FiltrosCupons, FiltrosUsosCupom } from "@fechadin/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as CupomCrud from "../crud/cupom.crud";
import { alertaErroApi } from "../utils/alerts";

export const chavesCupom = {
    todos: ["cupons"] as const,
    listas: () => [...chavesCupom.todos, "lista"] as const,
    lista: (filtros: FiltrosCupons) => [...chavesCupom.listas(), filtros] as const,
    detalhe: (cupomId: string) => [...chavesCupom.todos, "detalhe", cupomId] as const,
    usos: (cupomId: string, filtros: FiltrosUsosCupom) => [...chavesCupom.todos, "usos", cupomId, filtros] as const,
};

export const useListaCupons = (filtros: FiltrosCupons) => {
    return useQuery({
        queryKey: chavesCupom.lista(filtros),
        queryFn: () => CupomCrud.getLista(filtros),
        placeholderData: keepPreviousData,
    });
};

export const useCupom = (cupomId: string) => {
    return useQuery({ queryKey: chavesCupom.detalhe(cupomId), queryFn: () => CupomCrud.get(cupomId) });
};

export const useUsosCupom = (cupomId: string, filtros: FiltrosUsosCupom) => {
    return useQuery({
        queryKey: chavesCupom.usos(cupomId, filtros),
        queryFn: () => CupomCrud.getUsos(cupomId, filtros),
        placeholderData: keepPreviousData,
    });
};

export const useCriarCupom = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (dados: DadosCupom) => CupomCrud.create(dados),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesCupom.listas() }),
        onError: alertaErroApi,
    });
};

export const useEditarCupom = (cupomId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (dados: DadosEdicaoCupom) => CupomCrud.update(cupomId, dados),
        onSuccess: (cupom) => {
            queryClient.setQueryData(chavesCupom.detalhe(cupom.id), cupom);

            return queryClient.invalidateQueries({ queryKey: chavesCupom.listas() });
        },
        onError: alertaErroApi,
    });
};

export const useAtivarCupom = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ cupomId, ativar }: { cupomId: string; ativar: boolean }) =>
            ativar ? CupomCrud.ativar(cupomId) : CupomCrud.desativar(cupomId),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesCupom.todos }),
        onError: alertaErroApi,
    });
};

export const useExcluirCupom = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (cupomId: string) => CupomCrud.destroy(cupomId),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesCupom.listas() }),
        onError: alertaErroApi,
    });
};
