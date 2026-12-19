import type { DadosEmpresa } from "@fechadin/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as EmpresaCrud from "../crud/empresa.crud";
import { CHAVE_SESSAO } from "./sessao";

export const CHAVE_EMPRESA = ["empresa"] as const;

export const useEmpresa = () => useQuery({ queryKey: CHAVE_EMPRESA, queryFn: EmpresaCrud.get });

/** Grava um grupo de dados da empresa; a resposta da API substitui o cache, e a sessão é buscada de novo. */
const useSalvar = <Dados>(salvar: (dados: Dados) => Promise<DadosEmpresa>) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: salvar,
        onSuccess: (empresa) => {
            queryClient.setQueryData(CHAVE_EMPRESA, empresa);
            void queryClient.invalidateQueries({ queryKey: CHAVE_EMPRESA });
            void queryClient.invalidateQueries({ queryKey: CHAVE_SESSAO });
        },
    });
};

export const useSalvarMarca = () => useSalvar(EmpresaCrud.updateMarca);

export const useSalvarContato = () => useSalvar(EmpresaCrud.updateContato);

export const useSalvarCondicoes = () => useSalvar(EmpresaCrud.updateCondicoes);

export const useCorrigirTexto = () => useMutation({ mutationFn: EmpresaCrud.corrigirTexto });

export const useEnviarLogo = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: EmpresaCrud.enviarLogo,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE_EMPRESA }),
    });
};

export const useExcluirLogo = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: EmpresaCrud.destroyLogo,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE_EMPRESA }),
    });
};

export const useEncerrarAssistente = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: EmpresaCrud.encerrarAssistente,
        onSuccess: (usuario) => queryClient.setQueryData(CHAVE_SESSAO, usuario),
    });
};
