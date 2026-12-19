import type { DadosAprovacaoOrcamento, DadosPedidoAlteracao, OrcamentoPublico } from "@fechadin/shared";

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
