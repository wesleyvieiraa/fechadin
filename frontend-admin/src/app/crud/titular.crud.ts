import type {
    DadosBuscaTitular,
    DadosPedidoTitular,
    FiltrosPedidosTitular,
    PaginaResultado,
    PedidoTitular,
    ResultadoBuscaTitular,
} from "@fechadin/shared";

import { api } from "./api";

export const buscarTitular = async (dados: DadosBuscaTitular) => {
    const resposta = await api.post<ResultadoBuscaTitular>("/titulares/buscar", dados);

    return resposta.data;
};

export const listPedidos = async (filtros: FiltrosPedidosTitular) => {
    const resposta = await api.post<PaginaResultado<PedidoTitular>>("/titulares/pedidos/list", filtros);

    return resposta.data;
};

export const storePedido = async (dados: DadosPedidoTitular) => {
    await api.post("/titulares/pedidos", dados);
};
