import type { Cliente, DadosCliente, FiltrosClientes, PaginaResultado, ResumoCliente } from "@fechadin/shared";

import { api } from "./api";

export const getLista = async (filtros: FiltrosClientes) => {
    const resposta = await api.post<PaginaResultado<ResumoCliente>>("/clientes/list", filtros);

    return resposta.data;
};

export const get = async (clienteId: string) => {
    const resposta = await api.get<Cliente>(`/clientes/${clienteId}`);

    return resposta.data;
};

export const create = async (dados: DadosCliente) => {
    const resposta = await api.post<Cliente>("/clientes", dados);

    return resposta.data;
};

export const update = async (clienteId: string, dados: DadosCliente) => {
    const resposta = await api.patch<Cliente>(`/clientes/${clienteId}`, dados);

    return resposta.data;
};

export const destroy = async (clienteId: string) => {
    await api.delete(`/clientes/${clienteId}`);
};
