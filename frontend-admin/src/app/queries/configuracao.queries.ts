import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as ConfiguracaoCrud from "../crud/configuracao.crud";
import { alertaErroApi } from "../utils/alerts";

const CHAVE_CONFIGURACAO = ["configuracoes"] as const;

export const useConfiguracao = () => {
    return useQuery({ queryKey: CHAVE_CONFIGURACAO, queryFn: ConfiguracaoCrud.get });
};

export const useSalvarConfiguracao = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ConfiguracaoCrud.update,
        onSuccess: (configuracao) => queryClient.setQueryData(CHAVE_CONFIGURACAO, configuracao),
        onError: alertaErroApi,
    });
};
