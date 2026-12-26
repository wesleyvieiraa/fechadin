import type {
    CodigoSenhaConferido,
    DadosConferirCodigo,
    DadosConviteSuporte,
    DadosLogin,
    DadosLoginWhatsapp,
    DadosPedidoCodigo,
    DadosPedidoCodigoSenha,
    DadosRedefinirSenha,
    EsperaCodigo,
    DadosTrocarSenhaProvisoria,
    UsuarioLogado,
} from "@fechadin/shared";

import { api } from "./api";

export const login = async (dados: DadosLogin) => {
    const resposta = await api.post<UsuarioLogado>("/login", dados);

    return resposta.data;
};

export const pedirCodigoLogin = async (dados: DadosPedidoCodigo) => {
    const resposta = await api.post<EsperaCodigo>("/login/codigo", dados);

    return resposta.data;
};

export const loginWhatsapp = async (dados: DadosLoginWhatsapp) => {
    const resposta = await api.post<UsuarioLogado>("/login/whatsapp", dados);

    return resposta.data;
};

export const pedirCodigoSenha = async (dados: DadosPedidoCodigoSenha) => {
    const resposta = await api.post<EsperaCodigo>("/redefinir-senha/codigo", dados);

    return resposta.data;
};

export const conferirCodigoSenha = async (dados: DadosConferirCodigo) => {
    const resposta = await api.post<CodigoSenhaConferido>("/redefinir-senha/conferir", dados);

    return resposta.data;
};

export const redefinirSenha = async (dados: DadosRedefinirSenha) => {
    const resposta = await api.post<UsuarioLogado>("/redefinir-senha", dados);

    return resposta.data;
};

export const trocarSenhaProvisoria = async (dados: DadosTrocarSenhaProvisoria) => {
    const resposta = await api.post<UsuarioLogado>("/sessao/senha", dados);

    return resposta.data;
};

export const entrarComoSuporte = async (dados: DadosConviteSuporte) => {
    const resposta = await api.post<UsuarioLogado>("/suporte/entrar", dados);

    return resposta.data;
};

export const logout = async () => {
    await api.post("/logout");
};

export const getSessao = async () => {
    const resposta = await api.get<UsuarioLogado>("/sessao");

    return resposta.data;
};
