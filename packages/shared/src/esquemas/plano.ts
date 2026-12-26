import { z } from "zod";

import { ChaveFuncionalidade } from "../enums/funcionalidade";
import { esquemaFiltrosListagem } from "./listagem";

/** `null` quando o plano não tem limite nesse período. */
const montarEsquemaCota = (periodo: string) => {
    return z
        .number(`Informe quantos orçamentos ${periodo}.`)
        .int("Informe um número inteiro de orçamentos.")
        .min(1, `Informe pelo menos 1 orçamento ${periodo}.`)
        .max(1_000_000, `O máximo é 1.000.000 de orçamentos ${periodo}.`)
        .nullable();
};

export const esquemaPlano = z
    .object({
        nome: z.string().trim().min(1, "Informe o nome do plano.").max(60, "Use até 60 caracteres no nome."),
        preco_centavos: z
            .number("Informe o preço. Para plano gratuito, use zero.")
            .int("Informe o preço em centavos inteiros.")
            .nonnegative("O preço não pode ser negativo.")
            .max(99_999_999, "O preço máximo é R$ 999.999,99."),
        orcamentos_por_dia: montarEsquemaCota("por dia"),
        orcamentos_por_mes: montarEsquemaCota("por mês"),
        funcionalidades: z.array(z.enum(ChaveFuncionalidade)),
        mais_vendido: z.boolean("Informe se o plano é o mais vendido."),
    })
    .refine((plano) => plano.orcamentos_por_dia !== null || plano.orcamentos_por_mes !== null, {
        path: ["orcamentos_por_dia"],
        message: "Informe o limite por dia, por mês ou os dois.",
    });

export type DadosPlano = z.infer<typeof esquemaPlano>;

export const esquemaFiltrosPlanos = esquemaFiltrosListagem.extend({
    ordenar_por: z.enum(["nome", "preco"]),
    arquivados: z.boolean(),
});

export type FiltrosPlanos = z.infer<typeof esquemaFiltrosPlanos>;
