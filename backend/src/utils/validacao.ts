import { z } from "zod";

import { ErroApi } from "./erros";

z.config(z.locales.pt());

/** Valida `dados` com o schema Zod; lança `ErroApi` 422 com uma mensagem por problema encontrado. */
export const validarRequest = <Esquema extends z.ZodType>(esquema: Esquema, dados: unknown): z.infer<Esquema> => {
    const resultado = esquema.safeParse(dados);

    if (!resultado.success) {
        const mensagens = resultado.error.issues.map((problema) => problema.message);

        throw new ErroApi(422, mensagens);
    }

    return resultado.data;
};
