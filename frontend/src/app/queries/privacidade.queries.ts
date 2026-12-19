import { useMutation } from "@tanstack/react-query";

import * as PrivacidadeCrud from "../crud/privacidade.crud";
import { queryClient } from "./queryClient";
import { CHAVE_SESSAO } from "./sessao";

export const useExportarDados = () => useMutation({ mutationFn: PrivacidadeCrud.getExportacao });

export const useExcluirConta = () => useMutation({ mutationFn: PrivacidadeCrud.excluirConta });

/** Troca só os dados da sessão: os demais dados carregados continuam valendo. */
export const useAceitarDocumentos = () => {
    return useMutation({
        mutationFn: PrivacidadeCrud.aceitarDocumentos,
        onSuccess: (usuario) => queryClient.setQueryData(CHAVE_SESSAO, usuario),
    });
};
