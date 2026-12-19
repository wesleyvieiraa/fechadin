import type { Painel } from "@fechadin/shared";

import { api } from "./api";

export const get = async () => {
    const resposta = await api.get<Painel>("/painel");

    return resposta.data;
};
