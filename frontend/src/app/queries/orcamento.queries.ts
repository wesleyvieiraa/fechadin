import type { DadosOrcamento, FiltrosOrcamentos, Orcamento } from "@fechadin/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as OrcamentoCrud from "../crud/orcamento.crud";
import * as PainelCrud from "../crud/painel.crud";

/** Menor que os 15 minutos de validade da URL do PDF, para o link da tela aberta não vencer. */
const RENOVACAO_PDF_MS = 10 * 60 * 1000;

export const chavesOrcamento = {
    todos: ["orcamentos"] as const,
    listas: () => [...chavesOrcamento.todos, "lista"] as const,
    lista: (filtros: FiltrosOrcamentos) => [...chavesOrcamento.listas(), filtros] as const,
    detalhes: () => [...chavesOrcamento.todos, "detalhe"] as const,
    detalhe: (orcamentoId: string) => [...chavesOrcamento.detalhes(), orcamentoId] as const,
    painel: () => [...chavesOrcamento.todos, "painel"] as const,
};

export const useListaOrcamentos = (filtros: FiltrosOrcamentos) => {
    return useQuery({
        queryKey: chavesOrcamento.lista(filtros),
        queryFn: () => OrcamentoCrud.getLista(filtros),
        placeholderData: keepPreviousData,
    });
};

export const useOrcamento = (orcamentoId: string) => {
    return useQuery({
        queryKey: chavesOrcamento.detalhe(orcamentoId),
        queryFn: () => OrcamentoCrud.get(orcamentoId),
        refetchInterval: RENOVACAO_PDF_MS,
        refetchOnWindowFocus: "always",
    });
};

/** Métricas do mês; saem dos orçamentos, então a mudança em qualquer um deles as renova. */
export const usePainel = () => {
    return useQuery({ queryKey: chavesOrcamento.painel(), queryFn: PainelCrud.get });
};

export const useCriarOrcamento = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: OrcamentoCrud.create,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesOrcamento.todos }),
    });
};

export const useEditarOrcamento = (orcamentoId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (dados: DadosOrcamento) => OrcamentoCrud.update(orcamentoId, dados),
        onSuccess: (orcamento) => {
            queryClient.setQueryData(chavesOrcamento.detalhe(orcamentoId), orcamento);
            void queryClient.invalidateQueries({ queryKey: chavesOrcamento.todos });
        },
    });
};

export const useGerarPdf = (orcamentoId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: () => OrcamentoCrud.gerarPdf(orcamentoId),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesOrcamento.detalhe(orcamentoId) }),
    });
};

const useMudarPagamento = (orcamentoId: string, mudar: (orcamentoId: string) => Promise<Orcamento>) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: () => mudar(orcamentoId),
        onSuccess: (orcamento) => {
            queryClient.setQueryData(chavesOrcamento.detalhe(orcamentoId), orcamento);
            void queryClient.invalidateQueries({ queryKey: chavesOrcamento.todos });
        },
    });
};

export const useCobrarEtapa = (orcamentoId: string) => useMudarPagamento(orcamentoId, OrcamentoCrud.cobrarEtapa);

export const useConferirPagamento = (orcamentoId: string) => {
    return useMudarPagamento(orcamentoId, OrcamentoCrud.conferirPagamento);
};

export const useMarcarEnviado = (orcamentoId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: () => OrcamentoCrud.enviar(orcamentoId),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesOrcamento.todos }),
    });
};
