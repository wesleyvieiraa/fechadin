import type { DadosCadastro, DadosFormularioCadastro, OpcoesCadastro } from "@fechadin/shared";

import { URL_API } from "./constantes";

const MENSAGEM_PADRAO = "Não foi possível concluir. Verifique a conexão e tente de novo.";

/** Erro com a mensagem pronta para a tela. */
export class ErroCadastro extends Error {}

const chamar = async (caminho: string, opcoes?: RequestInit): Promise<Response> => {
    let resposta: Response;

    try {
        resposta = await fetch(`${URL_API}/web${caminho}`, { credentials: "include", ...opcoes });
    } catch {
        throw new ErroCadastro(MENSAGEM_PADRAO);
    }

    if (!resposta.ok) {
        const corpo = (await resposta.json().catch(() => null)) as { errors?: string[] } | null;

        throw new ErroCadastro(corpo?.errors?.[0] ?? MENSAGEM_PADRAO);
    }

    return resposta;
};

const enviar = (caminho: string, dados: object) => {
    return chamar(caminho, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados),
    });
};

export const buscarOpcoes = async () => {
    const resposta = await chamar("/cadastro/opcoes");

    return (await resposta.json()) as OpcoesCadastro;
};

export const pedirCodigo = async (dados: DadosFormularioCadastro) => {
    await enviar("/cadastro/codigo", dados);
};

/** Cria a conta; a resposta grava o cookie de sessão da plataforma. */
export const cadastrar = async (dados: DadosCadastro) => {
    await enviar("/cadastro", dados);
};
