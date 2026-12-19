import { z } from "zod";

import { ChaveFuncionalidade, LimiteFuncionalidade } from "../enums/funcionalidade";
import { esquemaFiltrosListagem } from "./listagem";

export const esquemaFiltrosEmpresas = esquemaFiltrosListagem.extend({
    ordenar_por: z.enum(["nome", "criado_em"]),
});

export type FiltrosEmpresas = z.infer<typeof esquemaFiltrosEmpresas>;

export const esquemaPrazoTeste = z.object({
    /** Último dia do teste, no calendário de Brasília. */
    ultimo_dia: z.iso.date("Informe o último dia do teste."),
});

export type DadosPrazoTeste = z.infer<typeof esquemaPrazoTeste>;

export const esquemaPrecoPersonalizado = z.object({
    /** Preço por mês; `null` volta ao preço do plano. */
    preco_centavos: z
        .number("Informe o preço por mês.")
        .int("Informe o preço em centavos inteiros.")
        .positive("Para não cobrar nada, use a cortesia.")
        .max(99_999_999, "O preço máximo é R$ 999.999,99.")
        .nullable(),
});

export type DadosPrecoPersonalizado = z.infer<typeof esquemaPrecoPersonalizado>;

export const esquemaCortesia = z.object({
    plano_id: z.uuid("Escolha um plano."),
    /** Último dia da cortesia; vazio vale até ser encerrada. */
    ultimo_dia: z.iso.date("Informe uma data válida.").or(z.literal("")),
});

export type DadosCortesia = z.infer<typeof esquemaCortesia>;

export const esquemaCotaExtra = z.object({
    quantidade: z
        .number("Informe quantos orçamentos.")
        .int("Informe um número inteiro de orçamentos.")
        .min(1, "Informe pelo menos 1 orçamento.")
        .max(1000, "Dê até 1.000 orçamentos por vez."),
});

export type DadosCotaExtra = z.infer<typeof esquemaCotaExtra>;

/** O que o cliente tem de diferente do plano; chave ausente ou `undefined` segue o plano. */
export const esquemaFuncionalidadesEmpresa = z.object({
    funcionalidades: z.partialRecord(z.enum(ChaveFuncionalidade), z.boolean().optional()),
    /** `null` tira o limite. */
    limites: z.partialRecord(
        z.enum(LimiteFuncionalidade),
        z
            .number("Informe o limite de orçamentos.")
            .int("Informe um número inteiro de orçamentos.")
            .min(1, "Informe pelo menos 1 orçamento.")
            .max(1_000_000, "O máximo é 1.000.000 de orçamentos.")
            .nullable()
            .optional(),
    ),
});

export type DadosFuncionalidadesEmpresa = z.infer<typeof esquemaFuncionalidadesEmpresa>;

export const esquemaEntradaSuporte = z.object({
    somente_leitura: z.boolean("Escolha se a sessão é só para ver ou se pode alterar."),
});

export type DadosEntradaSuporte = z.infer<typeof esquemaEntradaSuporte>;

/** Convite de uso único que a plataforma troca pela sessão de suporte. */
export const esquemaConviteSuporte = z.object({
    token: z.string("Link de acesso inválido.").min(1, "Link de acesso inválido.").max(200, "Link de acesso inválido."),
});

export type DadosConviteSuporte = z.infer<typeof esquemaConviteSuporte>;
