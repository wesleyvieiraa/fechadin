import type { EsperaCodigo } from "@fechadin/shared";
import { isAxiosError } from "axios";

const MENSAGEM_PADRAO = "Não foi possível concluir. Tente novamente.";

/** Primeira mensagem do envelope `{ errors: [...] }` da API, ou a mensagem genérica. */
export const extrairMensagemErro = (erro: unknown): string => {
    if (isAxiosError<{ errors?: string[] }>(erro)) {
        return erro.response?.data?.errors?.[0] ?? MENSAGEM_PADRAO;
    }

    return MENSAGEM_PADRAO;
};

/** Segundos de espera de um bloqueio por tempo (429); `null` nos demais erros. */
export const extrairEspera = (erro: unknown): number | null => {
    return isAxiosError<Partial<EsperaCodigo>>(erro) ? (erro.response?.data?.aguardar_segundos ?? null) : null;
};
