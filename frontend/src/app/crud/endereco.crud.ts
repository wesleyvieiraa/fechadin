import type { EnderecoCep } from "@fechadin/shared";

import { api } from "./api";

export const getPorCep = async (cep: string) => {
    const resposta = await api.get<EnderecoCep>(`/ceps/${cep}`);

    return resposta.data;
};
