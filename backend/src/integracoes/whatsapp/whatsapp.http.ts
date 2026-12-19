import { ErroCanal } from "./whatsapp";

const TEMPO_LIMITE_MS = 30_000;
const STATUS_TEMPORARIOS = [401, 403, 408, 425, 429];

/** Chama o provedor e lança `ErroCanal` fora do 2xx, só com o status: o corpo pode ter dado pessoal. */
export const chamar = async (provedor: string, url: string | URL, opcoes: RequestInit): Promise<Response> => {
    const resposta = await fetch(url, { ...opcoes, signal: AbortSignal.timeout(TEMPO_LIMITE_MS) });

    if (!resposta.ok) {
        const definitivo = resposta.status < 500 && !STATUS_TEMPORARIOS.includes(resposta.status);

        throw new ErroCanal(`${provedor} respondeu ${resposta.status}.`, definitivo);
    }

    return resposta;
};

/** Cópia do conteúdo no tipo que o `FormData` aceita. */
export const montarArquivo = (conteudo: Buffer, mime: string): Blob => {
    return new Blob([new Uint8Array(conteudo)], { type: mime });
};
