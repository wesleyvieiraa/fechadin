import type { AdministradorLogado, DadosCodigoAdmin, DadosLoginAdmin } from "@fechadin/shared";

import { api } from "./api";

/** Devolve o administrador logado no navegador confiável; `null` quando falta o código, em `confirmarCodigo`. */
export const login = async (dados: DadosLoginAdmin) => {
    const resposta = await api.post<AdministradorLogado | "">("/login", dados);

    return resposta.data || null;
};

export const confirmarCodigo = async (dados: DadosCodigoAdmin) => {
    const resposta = await api.post<AdministradorLogado>("/login/codigo", dados);

    return resposta.data;
};

export const logout = async () => {
    await api.post("/logout");
};

export const getSessao = async () => {
    const resposta = await api.get<AdministradorLogado>("/sessao");

    return resposta.data;
};
