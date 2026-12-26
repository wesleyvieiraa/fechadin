import type { DadosTemplate } from "@fechadin/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as TemplateCrud from "../crud/template.crud";
import { CHAVE_EMPRESA } from "./empresa.queries";

/** Começa pela chave da empresa: mudar a marca ou o logo também renova o modelo. */
const CHAVE_TEMPLATE = [...CHAVE_EMPRESA, "template"] as const;

/** Menor que os 15 minutos de validade da URL do logo. */
const RENOVACAO_LOGO_MS = 10 * 60 * 1000;

export const useTemplate = () => {
    return useQuery({ queryKey: CHAVE_TEMPLATE, queryFn: TemplateCrud.get, refetchInterval: RENOVACAO_LOGO_MS });
};

/** Sem `personalizavel`, envia só o que o plano deixa mudar. */
export const useSalvarTemplate = (personalizavel: boolean) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (dados: DadosTemplate) =>
            personalizavel ? TemplateCrud.update(dados) : TemplateCrud.updateBasico(dados),
        onSuccess: (template) => {
            queryClient.setQueryData(CHAVE_TEMPLATE, template);
            void queryClient.invalidateQueries({ queryKey: CHAVE_EMPRESA, exact: true });
        },
    });
};
