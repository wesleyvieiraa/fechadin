import type { FiltrosAssinaturasAdmin, FiltrosFaturasAdmin } from "@fechadin/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as CobrancaCrud from "../crud/cobranca.crud";
import * as EmpresaCrud from "../crud/empresa.crud";
import { alertaErroApi } from "../utils/alerts";
import { chavesEmpresa } from "./empresa.queries";

export const chavesCobranca = {
    assinaturas: (filtros: FiltrosAssinaturasAdmin) => ["cobranca", "assinaturas", filtros] as const,
    faturas: ["cobranca", "faturas"] as const,
};

export const useListaAssinaturas = (filtros: FiltrosAssinaturasAdmin) => {
    return useQuery({
        queryKey: chavesCobranca.assinaturas(filtros),
        queryFn: () => CobrancaCrud.listAssinaturas(filtros),
        placeholderData: keepPreviousData,
    });
};

export const useListaFaturas = (filtros: FiltrosFaturasAdmin) => {
    return useQuery({
        queryKey: [...chavesCobranca.faturas, filtros],
        queryFn: () => CobrancaCrud.listFaturas(filtros),
        placeholderData: keepPreviousData,
    });
};

/** Reenvio a partir da lista geral, onde cada fatura é de uma empresa. */
export const useReenviarCobrancaFatura = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ empresa_id, fatura_id }: { empresa_id: string; fatura_id: string }) => {
            return EmpresaCrud.reenviarCobranca(empresa_id, fatura_id);
        },
        onSuccess: (_, { empresa_id }) =>
            queryClient.invalidateQueries({ queryKey: chavesEmpresa.faturas(empresa_id) }),
        onError: alertaErroApi,
    });
};
