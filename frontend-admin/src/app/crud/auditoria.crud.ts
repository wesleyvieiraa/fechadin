import type { FiltrosAuditorias, ListaAuditorias } from "@fechadin/shared";

import { api } from "./api";

export const listAuditorias = async (filtros: FiltrosAuditorias) => {
    const resposta = await api.post<ListaAuditorias>("/auditorias/list", filtros);

    return resposta.data;
};
