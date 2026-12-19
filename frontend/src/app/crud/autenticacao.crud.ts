import type {
    DadosConviteSuporte,
    DadosLogin,
    DadosLoginWhatsapp,
    DadosPedidoCodigo,
    DadosPedidoCodigoSenha,
    DadosRedefinirSenha,
    UsuarioLogado,
} from "@fechadin/shared";

import { api } from "./api";

export const login = async (dados: DadosLogin) => {
    const resposta = await api.post<UsuarioLogado>("/login", dados);

    return resposta.data;
};

export const pedirCodigoLogin = async (dados: DadosPedidoCodigo) => {
    await api.post("/login/codigo", dados);
};

export const loginWhatsapp = async (dados: DadosLoginWhatsapp) => {
    const resposta = await api.post<UsuarioLogado>("/login/whatsapp", dados);

    return resposta.data;
};

export const pedirCodigoSenha = async (dados: DadosPedidoCodigoSenha) => {
    await api.post("/redefinir-senha/codigo", dados);
};

export const redefinirSenha = async (dados: DadosRedefinirSenha) => {
    const resposta = await api.post<UsuarioLogado>("/redefinir-senha", dados);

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
