import type {
    DadosCondicoesEmpresa,
    DadosContatoEmpresa,
    DadosCorrecaoTexto,
    DadosEmpresa,
    DadosMarcaEmpresa,
    LogoEnviado,
    TextoCorrigido,
    UsuarioLogado,
} from "@fechadin/shared";

import { api } from "./api";

export const get = async () => {
    const resposta = await api.get<DadosEmpresa>("/empresa");

    return resposta.data;
};

export const updateMarca = async (dados: DadosMarcaEmpresa) => {
    const resposta = await api.patch<DadosEmpresa>("/empresa/marca", dados);

    return resposta.data;
};

export const updateContato = async (dados: DadosContatoEmpresa) => {
    const resposta = await api.patch<DadosEmpresa>("/empresa/contato", dados);

    return resposta.data;
};

export const updateCondicoes = async (dados: DadosCondicoesEmpresa) => {
    const resposta = await api.patch<DadosEmpresa>("/empresa/condicoes", dados);

    return resposta.data;
};

export const corrigirTexto = async (dados: DadosCorrecaoTexto) => {
    const resposta = await api.post<TextoCorrigido>("/empresa/corrigir-texto", dados);

    return resposta.data;
};

/** O arquivo é o próprio corpo da requisição, sem `multipart`. */
export const enviarLogo = async (arquivo: File) => {
    const resposta = await api.post<LogoEnviado>("/empresa/logo", arquivo, {
        headers: { "Content-Type": arquivo.type },
    });

    return resposta.data;
};

export const destroyLogo = async () => {
    await api.delete("/empresa/logo");
};

export const encerrarAssistente = async () => {
    const resposta = await api.post<UsuarioLogado>("/empresa/encerrar-assistente");

    return resposta.data;
};
