import type {
    DadosAprovacaoOrcamento,
    DadosPagarEtapa,
    DadosPedidoAlteracao,
    OpcaoPagamento,
    OrcamentoPublico,
    PagamentoIniciado,
} from "@fechadin/shared";

import { apiPublica } from "./api";

export const get = async (token: string) => {
    const resposta = await apiPublica.get<OrcamentoPublico>(`/orcamentos/${token}`);

    return resposta.data;
};

export const visualizar = async (token: string) => {
    await apiPublica.post(`/orcamentos/${token}/visualizar`);
};

export const aprovar = async (token: string, dados: DadosAprovacaoOrcamento) => {
    const resposta = await apiPublica.post<OrcamentoPublico>(`/orcamentos/${token}/aprovar`, dados);

    return resposta.data;
};

export const pedirAlteracao = async (token: string, dados: DadosPedidoAlteracao) => {
    const resposta = await apiPublica.post<OrcamentoPublico>(`/orcamentos/${token}/pedir-alteracao`, dados);

    return resposta.data;
};

export const getOpcoesPagamento = async (token: string) => {
    const resposta = await apiPublica.get<OpcaoPagamento[]>(`/orcamentos/${token}/pagamento`);

    return resposta.data;
};

export const iniciarPagamento = async (token: string, dados: DadosPagarEtapa) => {
    const resposta = await apiPublica.post<PagamentoIniciado>(`/orcamentos/${token}/pagamento`, dados);

    return resposta.data;
};

/** Consulta o provedor de pagamento e devolve o orçamento com o que mudou. */
export const conferirPagamento = async (token: string) => {
    const resposta = await apiPublica.post<OrcamentoPublico>(`/orcamentos/${token}/pagamento/conferir`);

    return resposta.data;
};
