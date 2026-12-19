import axios, { isAxiosError } from "axios";

import { definirSessao } from "../queries/sessao";
import { Constants } from "../utils/Constants";

/** Instância única do Axios: envia o cookie de sessão em toda chamada à API. */
export const api = axios.create({
    baseURL: Constants.baseUrl,
    withCredentials: true,
});

/** Sessão encerrada no servidor: limpa a sessão local, e o guarda de rotas leva ao login. */
api.interceptors.response.use(undefined, (erro: unknown) => {
    if (isAxiosError(erro) && erro.response?.status === 401 && !erro.config?.url?.startsWith("/login")) {
        definirSessao(null);
    }

    return Promise.reject(erro);
});
