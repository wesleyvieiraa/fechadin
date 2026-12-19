import type { AdministradorLogado, DadosCodigoAdmin, DadosLoginAdmin } from "@fechadin/shared";

import { api } from "./api";

/** Confere e-mail e senha; a sessão só abre em `confirmarCodigo`. */
export const login = async (dados: DadosLoginAdmin) => {
    await api.post("/login", dados);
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
