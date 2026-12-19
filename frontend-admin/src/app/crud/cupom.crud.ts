import type {
    Cupom,
    DadosCupom,
    DadosEdicaoCupom,
    FiltrosCupons,
    FiltrosUsosCupom,
    ListaCupons,
    PaginaResultado,
    UsoCupom,
} from "@fechadin/shared";

import { api } from "./api";

export const getLista = async (filtros: FiltrosCupons) => {
    const resposta = await api.post<ListaCupons>("/cupons/list", filtros);

    return resposta.data;
};

export const get = async (cupomId: string) => {
    const resposta = await api.get<Cupom>(`/cupons/${cupomId}`);

    return resposta.data;
};

export const getUsos = async (cupomId: string, filtros: FiltrosUsosCupom) => {
    const resposta = await api.post<PaginaResultado<UsoCupom>>(`/cupons/${cupomId}/usos/list`, filtros);

    return resposta.data;
};

export const create = async (dados: DadosCupom) => {
    const resposta = await api.post<Cupom>("/cupons", dados);

    return resposta.data;
};

export const update = async (cupomId: string, dados: DadosEdicaoCupom) => {
    const resposta = await api.patch<Cupom>(`/cupons/${cupomId}`, dados);

    return resposta.data;
};

export const ativar = async (cupomId: string) => {
    const resposta = await api.post<Cupom>(`/cupons/${cupomId}/ativar`);

    return resposta.data;
};

export const desativar = async (cupomId: string) => {
    const resposta = await api.post<Cupom>(`/cupons/${cupomId}/desativar`);

    return resposta.data;
};

export const destroy = async (cupomId: string) => {
    await api.delete(`/cupons/${cupomId}`);
};
