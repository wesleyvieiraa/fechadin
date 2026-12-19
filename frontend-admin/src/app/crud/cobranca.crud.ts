import type {
    FiltrosAssinaturasAdmin,
    FiltrosFaturasAdmin,
    ListaAssinaturasAdmin,
    ListaFaturasAdmin,
} from "@fechadin/shared";

import { api } from "./api";

export const listAssinaturas = async (filtros: FiltrosAssinaturasAdmin) => {
    const resposta = await api.post<ListaAssinaturasAdmin>("/assinaturas/list", filtros);

    return resposta.data;
};

export const listFaturas = async (filtros: FiltrosFaturasAdmin) => {
    const resposta = await api.post<ListaFaturasAdmin>("/faturas/list", filtros);

    return resposta.data;
};
