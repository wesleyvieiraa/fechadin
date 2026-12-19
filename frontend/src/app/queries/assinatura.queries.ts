import type { DadosEscolhaPlano, FiltrosFaturas } from "@fechadin/shared";
import { keepPreviousData, type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as AssinaturaCrud from "../crud/assinatura.crud";
import { CHAVE_SESSAO } from "./sessao";

const chavesAssinatura = {
    todos: ["assinatura"] as const,
    detalhe: () => [...chavesAssinatura.todos, "detalhe"] as const,
    planos: () => [...chavesAssinatura.todos, "planos"] as const,
    faturas: (filtros: FiltrosFaturas) => [...chavesAssinatura.todos, "faturas", filtros] as const,
    troca: (dados: DadosEscolhaPlano) => [...chavesAssinatura.todos, "troca", dados] as const,
};

/** A sessão traz o plano e a situação, então muda junto. */
export const invalidarAssinatura = (queryClient: QueryClient) => {
    return Promise.all([
        queryClient.invalidateQueries({ queryKey: chavesAssinatura.todos }),
        queryClient.invalidateQueries({ queryKey: CHAVE_SESSAO }),
    ]);
};

/** Busca de novo a cada abertura da tela: o uso da cota muda com os orçamentos feitos pelo WhatsApp. */
export const useAssinatura = () => {
    return useQuery({
        queryKey: chavesAssinatura.detalhe(),
        queryFn: AssinaturaCrud.get,
        refetchOnMount: "always",
    });
};

export const usePlanos = () => {
    return useQuery({ queryKey: chavesAssinatura.planos(), queryFn: AssinaturaCrud.getPlanos });
};

export const useFaturas = (filtros: FiltrosFaturas) => {
    return useQuery({
        queryKey: chavesAssinatura.faturas(filtros),
        queryFn: () => AssinaturaCrud.getFaturas(filtros),
        placeholderData: keepPreviousData,
    });
};

/** O valor depende do dia: não reaproveita simulação anterior. */
export const useSimulacaoTroca = (dados: DadosEscolhaPlano) => {
    return useQuery({
        queryKey: chavesAssinatura.troca(dados),
        queryFn: () => AssinaturaCrud.getSimulacaoTroca(dados),
        gcTime: 0,
        retry: false,
    });
};

/** Termina depois que a tela já está com os dados novos. */
const useMudanca = <Dados, Retorno>(mutationFn: (dados: Dados) => Promise<Retorno>) => {
    const queryClient = useQueryClient();

    return useMutation({ mutationFn, onSuccess: () => invalidarAssinatura(queryClient) });
};

/** Prévia do desconto: mutação, porque cada código digitado é uma consulta nova. */
export const useConsultarCupom = () => useMutation({ mutationFn: AssinaturaCrud.consultarCupom });

export const useContratarPlano = () => useMudanca(AssinaturaCrud.contratar);

export const useTrocarPlano = () => useMudanca(AssinaturaCrud.trocar);

export const useCancelarAssinatura = () => useMudanca(() => AssinaturaCrud.cancelar());

export const useReativarAssinatura = () => useMudanca(() => AssinaturaCrud.reativar());

export const useComprarPacote = () => useMudanca(() => AssinaturaCrud.comprarPacote());
