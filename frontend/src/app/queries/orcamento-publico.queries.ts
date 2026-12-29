import {
    type DadosAprovacaoOrcamento,
    type DadosPagarEtapa,
    type DadosPedidoAlteracao,
    type OrcamentoPublico,
    SituacaoLink,
} from "@fechadin/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useEffect } from "react";

import * as OrcamentoPublicoCrud from "../crud/orcamento-publico.crud";

/** Menor que os 15 minutos de validade das URLs do PDF e do logo. */
const RENOVACAO_MS = 10 * 60 * 1000;
const ESPERA_PDF_MS = 5000;
const ESPERA_PAGAMENTO_MS = 8000;

const montarChave = (token: string) => ["orcamento-publico", token] as const;

const faltaPdf = (orcamento: OrcamentoPublico | undefined) => {
    return orcamento?.situacao === SituacaoLink.DISPONIVEL && !orcamento.pdf_url;
};

/** Sem sessão não há tempo real, então a tela consulta de novo até o PDF ficar pronto. */
export const useOrcamentoPublico = (token: string) => {
    return useQuery({
        queryKey: montarChave(token),
        queryFn: () => OrcamentoPublicoCrud.get(token),
        retry: (tentativas, erro) => !(isAxiosError(erro) && erro.response) && tentativas < 2,
        refetchInterval: ({ state }) => (faltaPdf(state.data) ? ESPERA_PDF_MS : RENOVACAO_MS),
        refetchOnWindowFocus: "always",
    });
};

/** Registra a visita quando `ativo`; a API ignora as repetidas, e a falha não atrapalha a leitura. */
export const useRegistrarVisita = (token: string, ativo: boolean) => {
    useEffect(() => {
        if (ativo) {
            OrcamentoPublicoCrud.visualizar(token).catch(() => undefined);
        }
    }, [token, ativo]);
};

const useResposta = <Dados>(token: string, responder: (token: string, dados: Dados) => Promise<OrcamentoPublico>) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (dados: Dados) => responder(token, dados),
        onSuccess: (orcamento) => queryClient.setQueryData(montarChave(token), orcamento),
    });
};

export const useAprovar = (token: string) => {
    return useResposta<DadosAprovacaoOrcamento>(token, OrcamentoPublicoCrud.aprovar);
};

export const usePedirAlteracao = (token: string) => {
    return useResposta<DadosPedidoAlteracao>(token, OrcamentoPublicoCrud.pedirAlteracao);
};

/** Formas e totais da etapa; o provedor calcula a taxa, então cada etapa tem a sua consulta. */
export const useOpcoesPagamento = (token: string, etapa: number | null) => {
    return useQuery({
        queryKey: [...montarChave(token), "opcoes", etapa],
        queryFn: () => OrcamentoPublicoCrud.getOpcoesPagamento(token),
        staleTime: RENOVACAO_MS,
        retry: 1,
    });
};

export const useIniciarPagamento = (token: string) => {
    return useMutation({ mutationFn: (dados: DadosPagarEtapa) => OrcamentoPublicoCrud.iniciarPagamento(token, dados) });
};

export const useConferirPagamento = (token: string) => {
    return useResposta<void>(token, OrcamentoPublicoCrud.conferirPagamento);
};

/** Enquanto montado, busca o orçamento de tempo em tempo para mostrar o pagamento confirmado. */
export const useAcompanharPagamento = (token: string) => {
    const queryClient = useQueryClient();

    useEffect(() => {
        const intervalo = setInterval(() => {
            void queryClient.invalidateQueries({ queryKey: montarChave(token), exact: true });
        }, ESPERA_PAGAMENTO_MS);

        return () => clearInterval(intervalo);
    }, [queryClient, token]);
};
