import type { DadosEntradaSuporte, EmpresaDetalhada, FiltrosEmpresas, FiltrosFaturas } from "@fechadin/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as EmpresaCrud from "../crud/empresa.crud";
import { alertaErroApi } from "../utils/alerts";

export const chavesEmpresa = {
    todas: ["empresas"] as const,
    listas: () => [...chavesEmpresa.todas, "lista"] as const,
    lista: (filtros: FiltrosEmpresas) => [...chavesEmpresa.listas(), filtros] as const,
    planos: () => [...chavesEmpresa.todas, "planos"] as const,
    detalhe: (empresaId: string) => [...chavesEmpresa.todas, "detalhe", empresaId] as const,
    faturas: (empresaId: string) => [...chavesEmpresa.todas, "faturas", empresaId] as const,
};

export const useListaEmpresas = (filtros: FiltrosEmpresas) => {
    return useQuery({
        queryKey: chavesEmpresa.lista(filtros),
        queryFn: () => EmpresaCrud.getLista(filtros),
        placeholderData: keepPreviousData,
    });
};

export const useEmpresa = (empresaId: string) => {
    return useQuery({ queryKey: chavesEmpresa.detalhe(empresaId), queryFn: () => EmpresaCrud.get(empresaId) });
};

/** Planos que podem ser escolhidos para um cliente; só busca quem pode escolher. */
export const usePlanosEmpresa = (habilitada: boolean) => {
    return useQuery({ queryKey: chavesEmpresa.planos(), queryFn: EmpresaCrud.getPlanos, enabled: habilitada });
};

export const useFaturasEmpresa = (empresaId: string, filtros: FiltrosFaturas) => {
    return useQuery({
        queryKey: [...chavesEmpresa.faturas(empresaId), filtros],
        queryFn: () => EmpresaCrud.getFaturas(empresaId, filtros),
        placeholderData: keepPreviousData,
    });
};

/** Ação que devolve o cliente atualizado; quem usa mostra o erro. */
const useAcaoEmpresa = <Dados>(
    empresaId: string,
    acao: (empresaId: string, dados: Dados) => Promise<EmpresaDetalhada>,
) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (dados: Dados) => acao(empresaId, dados),
        onSuccess: (empresa) => {
            queryClient.setQueryData(chavesEmpresa.detalhe(empresaId), empresa);

            return Promise.all([
                queryClient.invalidateQueries({ queryKey: chavesEmpresa.listas() }),
                queryClient.invalidateQueries({ queryKey: chavesEmpresa.faturas(empresaId) }),
            ]);
        },
    });
};

export const useAlterarPrazoTeste = (empresaId: string) => useAcaoEmpresa(empresaId, EmpresaCrud.alterarPrazoTeste);

export const useTrocarPlano = (empresaId: string) => useAcaoEmpresa(empresaId, EmpresaCrud.trocarPlano);

export const useDefinirPreco = (empresaId: string) => useAcaoEmpresa(empresaId, EmpresaCrud.definirPreco);

export const useConcederCortesia = (empresaId: string) => useAcaoEmpresa(empresaId, EmpresaCrud.concederCortesia);

export const useEncerrarCortesia = (empresaId: string) => {
    return useAcaoEmpresa<void>(empresaId, EmpresaCrud.encerrarCortesia);
};

export const useAdicionarCota = (empresaId: string) => useAcaoEmpresa(empresaId, EmpresaCrud.adicionarCota);

export const useDefinirBloqueio = (empresaId: string) => {
    return useAcaoEmpresa(empresaId, (id, bloquear: boolean) =>
        bloquear ? EmpresaCrud.bloquear(id) : EmpresaCrud.desbloquear(id),
    );
};

export const useDefinirFuncionalidades = (empresaId: string) => {
    return useAcaoEmpresa(empresaId, EmpresaCrud.definirFuncionalidades);
};

export const useReenviarCobranca = (empresaId: string) => {
    return useMutation({
        mutationFn: (faturaId: string) => EmpresaCrud.reenviarCobranca(empresaId, faturaId),
        onError: alertaErroApi,
    });
};

/** Gera o endereço que abre a plataforma como o cliente; a entrada já fica na auditoria. */
export const useEntrarComoCliente = (empresaId: string) => {
    return useMutation({
        mutationFn: (dados: DadosEntradaSuporte) => EmpresaCrud.entrarComoCliente(empresaId, dados),
    });
};
