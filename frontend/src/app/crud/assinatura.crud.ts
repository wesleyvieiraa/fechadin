import type {
    Assinatura,
    DadosCartao,
    DadosConsultaCupom,
    DadosContratacao,
    DadosEscolhaPlano,
    Fatura,
    FiltrosFaturas,
    PagamentoCartao,
    PaginaResultado,
    PixFatura,
    PlanoPublico,
    PreviaCupom,
    SimulacaoTroca,
} from "@fechadin/shared";

import { api } from "./api";

/** Endereço para pagar; `null` quando não há nada a pagar. */
type RetornoPagamento = { url_pagamento: string | null };

export const get = async () => {
    const resposta = await api.get<Assinatura>("/assinatura");

    return resposta.data;
};

export const getPlanos = async () => {
    const resposta = await api.get<PlanoPublico[]>("/assinatura/planos");

    return resposta.data;
};

export const getFaturas = async (filtros: FiltrosFaturas) => {
    const resposta = await api.post<PaginaResultado<Fatura>>("/assinatura/faturas/list", filtros);

    return resposta.data;
};

export const getSimulacaoTroca = async (dados: DadosEscolhaPlano) => {
    const resposta = await api.post<SimulacaoTroca>("/assinatura/simular-troca", dados);

    return resposta.data;
};

export const consultarCupom = async (dados: DadosConsultaCupom) => {
    const resposta = await api.post<PreviaCupom>("/assinatura/consultar-cupom", dados);

    return resposta.data;
};

export const getPix = async (faturaId: string) => {
    const resposta = await api.get<PixFatura>(`/assinatura/faturas/${faturaId}/pix`);

    return resposta.data;
};

/** Sem `cartao`, cobra no que está salvo. */
export const pagarComCartao = async ({ fatura_id, cartao }: { fatura_id: string; cartao: DadosCartao | null }) => {
    const url = `/assinatura/faturas/${fatura_id}/${cartao ? "pagar-com-cartao" : "pagar-com-cartao-salvo"}`;
    const resposta = await api.post<PagamentoCartao>(url, cartao ?? undefined);

    return resposta.data;
};

export const salvarCartao = async (cartao: DadosCartao) => {
    const resposta = await api.post<Assinatura>("/assinatura/cartao", cartao);

    return resposta.data;
};

export const destroyCartao = async () => {
    const resposta = await api.delete<Assinatura>("/assinatura/cartao");

    return resposta.data;
};

export const contratar = async (dados: DadosContratacao) => {
    const resposta = await api.post<Assinatura>("/assinatura/contratar", dados);

    return resposta.data;
};

export const trocar = async (dados: DadosEscolhaPlano) => {
    const resposta = await api.post<RetornoPagamento>("/assinatura/trocar", dados);

    return resposta.data;
};

export const cancelar = async () => {
    const resposta = await api.post<Assinatura>("/assinatura/cancelar");

    return resposta.data;
};

export const reativar = async () => {
    const resposta = await api.post<Assinatura>("/assinatura/reativar");

    return resposta.data;
};

export const comprarPacote = async () => {
    const resposta = await api.post<RetornoPagamento>("/assinatura/comprar-pacote");

    return resposta.data;
};
