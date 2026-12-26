import type { DadosTemplate, DadosTemplateBasico, TemplateEmpresa } from "@fechadin/shared";

import { api } from "./api";

export const get = async () => {
    const resposta = await api.get<TemplateEmpresa>("/template");

    return resposta.data;
};

export const update = async (dados: DadosTemplate) => {
    const resposta = await api.patch<TemplateEmpresa>("/template", dados);

    return resposta.data;
};

export const updateBasico = async ({ cor_principal, formato_envio }: DadosTemplateBasico) => {
    const resposta = await api.patch<TemplateEmpresa>("/template/basico", { cor_principal, formato_envio });

    return resposta.data;
};
