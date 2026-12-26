import type { DadosCadastro, DadosFormularioCadastro, EsperaCodigo, OpcoesCadastro } from "@fechadin/shared";

import { URL_API } from "./constantes";

const MENSAGEM_PADRAO = "Não foi possível concluir. Verifique a conexão e tente de novo.";

/** Erro com a mensagem pronta para a tela. */
export class ErroCadastro extends Error {
    /** Preenchida quando o servidor recusa o pedido por tempo. */
    readonly aguardarSegundos?: number;

    constructor(mensagem: string, aguardarSegundos?: number) {
        super(mensagem);

        this.aguardarSegundos = aguardarSegundos;
    }
}

type RespostaErro = { errors?: string[] } & Partial<EsperaCodigo>;

const chamar = async (caminho: string, opcoes?: RequestInit): Promise<Response> => {
    let resposta: Response;

    try {
        resposta = await fetch(`${URL_API}/web${caminho}`, { credentials: "include", ...opcoes });
    } catch {
        throw new ErroCadastro(MENSAGEM_PADRAO);
    }

    if (!resposta.ok) {
        const corpo = (await resposta.json().catch(() => null)) as RespostaErro | null;

        throw new ErroCadastro(corpo?.errors?.[0] ?? MENSAGEM_PADRAO, corpo?.aguardar_segundos);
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

/** Devolve os segundos até o próximo pedido, também quando um código já foi enviado e a espera não acabou. */
export const pedirCodigo = async (dados: DadosFormularioCadastro) => {
    try {
        const resposta = await enviar("/cadastro/codigo", dados);
        const { aguardar_segundos } = (await resposta.json()) as EsperaCodigo;

        return { aguardar_segundos, enviado: true };
    } catch (erro) {
        if (erro instanceof ErroCadastro && erro.aguardarSegundos !== undefined) {
            return { aguardar_segundos: erro.aguardarSegundos, enviado: false };
        }

        throw erro;
    }
};

/** Cria a conta; a resposta grava o cookie de sessão da plataforma. */
export const cadastrar = async (dados: DadosCadastro) => {
    await enviar("/cadastro", dados);
};
