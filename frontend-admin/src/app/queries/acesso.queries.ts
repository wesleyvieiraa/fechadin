import type { DadosAdministrador, DadosPerfilAcesso, FiltrosAdministradores } from "@fechadin/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as AcessoCrud from "../crud/acesso.crud";
import { alertaErroApi } from "../utils/alerts";
import { CHAVE_SESSAO } from "./sessao";

export const chavesAcesso = {
    todos: ["acessos"] as const,
    perfis: () => [...chavesAcesso.todos, "perfis"] as const,
    administradores: (filtros: FiltrosAdministradores) =>
        [...chavesAcesso.todos, "administradores", "lista", filtros] as const,
    administrador: (administradorId: string) =>
        [...chavesAcesso.todos, "administradores", "detalhe", administradorId] as const,
};

/** Perfis e administradores mostram dados um do outro, e a conta editada pode ser a da sessão. */
const useInvalidarAcessos = () => {
    const queryClient = useQueryClient();

    return () =>
        Promise.all([
            queryClient.invalidateQueries({ queryKey: chavesAcesso.todos }),
            queryClient.invalidateQueries({ queryKey: CHAVE_SESSAO }),
        ]);
};

export const usePerfis = () => {
    return useQuery({ queryKey: chavesAcesso.perfis(), queryFn: AcessoCrud.getPerfis });
};

/** Cria o perfil ou, com `perfilId`, edita o existente. */
export const useSalvarPerfil = (perfilId?: string) => {
    return useMutation({
        mutationFn: (dados: DadosPerfilAcesso) =>
            perfilId ? AcessoCrud.updatePerfil(perfilId, dados) : AcessoCrud.createPerfil(dados),
        onSuccess: useInvalidarAcessos(),
        onError: alertaErroApi,
    });
};

export const useExcluirPerfil = () => {
    return useMutation({
        mutationFn: AcessoCrud.excluirPerfil,
        onSuccess: useInvalidarAcessos(),
        onError: alertaErroApi,
    });
};

export const useListaAdministradores = (filtros: FiltrosAdministradores) => {
    return useQuery({
        queryKey: chavesAcesso.administradores(filtros),
        queryFn: () => AcessoCrud.getAdministradores(filtros),
        placeholderData: keepPreviousData,
    });
};

/** Busca sempre de novo ao abrir: o formulário lê os valores iniciais uma vez só. */
export const useAdministrador = (administradorId: string) => {
    return useQuery({
        queryKey: chavesAcesso.administrador(administradorId),
        queryFn: () => AcessoCrud.getAdministrador(administradorId),
        gcTime: 0,
    });
};

export const useCriarAdministrador = () => {
    return useMutation({
        mutationFn: AcessoCrud.createAdministrador,
        onSuccess: useInvalidarAcessos(),
        onError: alertaErroApi,
    });
};

export const useEditarAdministrador = (administradorId: string) => {
    return useMutation({
        mutationFn: (dados: DadosAdministrador) => AcessoCrud.updateAdministrador(administradorId, dados),
        onSuccess: useInvalidarAcessos(),
        onError: alertaErroApi,
    });
};

export const useRedefinir2fa = () => {
    return useMutation({ mutationFn: AcessoCrud.redefinir2fa, onError: alertaErroApi });
};

export const useExcluirAdministrador = () => {
    return useMutation({
        mutationFn: AcessoCrud.excluirAdministrador,
        onSuccess: useInvalidarAcessos(),
        onError: alertaErroApi,
    });
};
