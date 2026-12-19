import type {
    Administrador,
    DadosAdministrador,
    DadosPerfilAcesso,
    FiltrosAdministradores,
    PaginaResultado,
    PerfilAcesso,
    Segredo2fa,
} from "@fechadin/shared";

import { api } from "./api";

export const getPerfis = async () => {
    const resposta = await api.get<PerfilAcesso[]>("/perfis-acesso");

    return resposta.data;
};

export const createPerfil = async (dados: DadosPerfilAcesso) => {
    const resposta = await api.post<PerfilAcesso>("/perfis-acesso", dados);

    return resposta.data;
};

export const updatePerfil = async (perfilId: string, dados: DadosPerfilAcesso) => {
    const resposta = await api.patch<PerfilAcesso>(`/perfis-acesso/${perfilId}`, dados);

    return resposta.data;
};

export const excluirPerfil = async (perfilId: string) => {
    await api.delete(`/perfis-acesso/${perfilId}`);
};

export const getAdministradores = async (filtros: FiltrosAdministradores) => {
    const resposta = await api.post<PaginaResultado<Administrador>>("/administradores/list", filtros);

    return resposta.data;
};

export const getAdministrador = async (administradorId: string) => {
    const resposta = await api.get<Administrador>(`/administradores/${administradorId}`);

    return resposta.data;
};

export const createAdministrador = async (dados: DadosAdministrador) => {
    const resposta = await api.post<{ administrador: Administrador; segredo_2fa: Segredo2fa }>(
        "/administradores",
        dados,
    );

    return resposta.data;
};

export const updateAdministrador = async (administradorId: string, dados: DadosAdministrador) => {
    const resposta = await api.patch<Administrador>(`/administradores/${administradorId}`, dados);

    return resposta.data;
};

export const redefinir2fa = async (administradorId: string) => {
    const resposta = await api.post<Segredo2fa>(`/administradores/${administradorId}/redefinir-2fa`);

    return resposta.data;
};

export const excluirAdministrador = async (administradorId: string) => {
    await api.delete(`/administradores/${administradorId}`);
};
