import { isAxiosError } from "axios";

const MENSAGEM_PADRAO = "Não foi possível concluir. Tente novamente.";

/** Primeira mensagem do envelope `{ errors: [...] }` da API, ou a mensagem genérica. */
export const extrairMensagemErro = (erro: unknown): string => {
    if (isAxiosError<{ errors?: string[] }>(erro)) {
        return erro.response?.data?.errors?.[0] ?? MENSAGEM_PADRAO;
    }

    return MENSAGEM_PADRAO;
};
