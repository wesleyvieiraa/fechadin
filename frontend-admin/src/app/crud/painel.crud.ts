import type { PainelAdmin } from "@fechadin/shared";

import { api } from "./api";

export const get = async () => {
    const resposta = await api.get<PainelAdmin>("/painel");

    return resposta.data;
};
