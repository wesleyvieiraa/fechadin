import type { DadosConfiguracao } from "@fechadin/shared";

import { api } from "./api";

export const get = async () => {
    const resposta = await api.get<DadosConfiguracao>("/configuracoes");

    return resposta.data;
};

export const update = async (dados: DadosConfiguracao) => {
    const resposta = await api.patch<DadosConfiguracao>("/configuracoes", dados);

    return resposta.data;
};
