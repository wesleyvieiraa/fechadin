import type { DadosAceiteDocumentos, DadosExcluirConta, UsuarioLogado } from "@fechadin/shared";
import { isAxiosError } from "axios";

import { api } from "./api";

/** ZIP com os dados da conta. O corpo do erro também chega como arquivo: volta a ser JSON antes de seguir. */
export const getExportacao = async (): Promise<Blob> => {
    try {
        const resposta = await api.get<Blob>("/privacidade/exportacao", { responseType: "blob" });

        return resposta.data;
    } catch (erro) {
        if (isAxiosError(erro) && erro.response?.data instanceof Blob) {
            erro.response.data = JSON.parse(await erro.response.data.text());
        }

        throw erro;
    }
};

export const excluirConta = async (dados: DadosExcluirConta) => {
    await api.post("/privacidade/excluir-conta", dados);
};

/** Aceita a versão publicada dos documentos pendentes; devolve a sessão sem pendências. */
export const aceitarDocumentos = async (dados: DadosAceiteDocumentos) => {
    const resposta = await api.post<UsuarioLogado>("/documentos/aceitar", dados);

    return resposta.data;
};
