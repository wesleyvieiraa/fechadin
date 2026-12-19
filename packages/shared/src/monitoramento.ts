/** Trechos do caminho a partir deste tamanho são tratados como token ou id e trocados por `:id`. */
const TAMANHO_MINIMO_IDENTIFICADOR = 16;

/**
 * Endereço sem query, sem âncora e com tokens e ids do caminho trocados por `:id`, para enviar ao Sentry sem dados
 * da sessão nem do link público. Endereço inválido vira texto vazio.
 */
export const mascararUrl = (url: string): string => {
    const partes = /^(https?:\/\/[^/?#\s]+)([^?#\s]*)(?:[?#].*)?$/.exec(url);

    if (!partes) {
        return "";
    }

    const [, origem, caminho] = partes as unknown as [string, string, string];
    const caminhoMascarado = caminho
        .split("/")
        .map((trecho) => (trecho.length >= TAMANHO_MINIMO_IDENTIFICADOR || /\d/.test(trecho) ? ":id" : trecho))
        .join("/");

    return `${origem}${caminhoMascarado}`;
};
