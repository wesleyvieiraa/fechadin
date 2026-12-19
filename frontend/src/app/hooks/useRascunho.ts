import { useEffect } from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";

import * as RascunhoUtil from "../utils/rascunho";

/** Guarda no navegador cada mudança do formulário; devolve a função que apaga o rascunho depois de salvar. */
export const useRascunho = <Dados extends FieldValues, Saida>(
    formulario: UseFormReturn<Dados, unknown, Saida>,
    usuarioId: string,
    nome: string,
) => {
    const { subscribe } = formulario;

    useEffect(() => {
        return subscribe({
            formState: { values: true },
            callback: ({ values }) => RascunhoUtil.salvar(usuarioId, nome, values),
        });
    }, [subscribe, usuarioId, nome]);

    return () => RascunhoUtil.limpar(usuarioId, nome);
};
