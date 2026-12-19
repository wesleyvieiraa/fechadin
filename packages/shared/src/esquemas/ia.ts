import { z } from "zod";

import { NomeProvedorIa } from "../enums/provedor-ia";

const PRECO_MAXIMO_USD = 1_000;

const montarEsquemaPreco = (descricao: string) => {
    return z
        .number(`Informe o preço ${descricao}. Use zero quando não se aplica.`)
        .nonnegative("O preço não pode ser negativo.")
        .max(PRECO_MAXIMO_USD, `O preço máximo é US$ ${PRECO_MAXIMO_USD}.`);
};

/** Preços em US$: por 1 milhão de tokens e, na transcrição, por minuto de áudio. */
export const esquemaPrecosIa = z.object({
    entrada: montarEsquemaPreco("de entrada"),
    saida: montarEsquemaPreco("de saída"),
    cache: montarEsquemaPreco("da leitura do cache"),
    escrita_cache: montarEsquemaPreco("da escrita no cache"),
    minuto: montarEsquemaPreco("por minuto de áudio"),
});

export const esquemaModeloIa = z.object({
    provedor: z.enum(NomeProvedorIa, "Escolha o provedor."),
    modelo: z
        .string()
        .trim()
        .min(1, "Informe o id do modelo na API do provedor.")
        .max(100, "Use até 100 caracteres no id do modelo.")
        .regex(/^\S+$/, "O id do modelo não tem espaços."),
    ativo: z.boolean(),
    precos: esquemaPrecosIa,
});

export type DadosModeloIa = z.infer<typeof esquemaModeloIa>;

export type PrecosModeloIa = DadosModeloIa["precos"];

export const esquemaTarefaIa = z
    .object({
        modelo_primario_id: z.uuid("Escolha o modelo primário."),
        modelo_fallback_1_id: z.uuid("Modelo inválido.").nullable(),
        modelo_fallback_2_id: z.uuid("Modelo inválido.").nullable(),
        maximo_tokens: z
            .number("Informe o máximo de tokens da resposta.")
            .int("Informe um número inteiro de tokens.")
            .min(0, "O máximo de tokens não pode ser negativo.")
            .max(200_000, "Use até 200.000 tokens."),
        tempo_limite_ms: z
            .number("Informe o tempo limite.")
            .int("Informe o tempo em milissegundos inteiros.")
            .min(1_000, "Use pelo menos 1.000 ms (1 segundo).")
            .max(300_000, "Use até 300.000 ms (5 minutos)."),
    })
    .refine((tarefa) => tarefa.modelo_fallback_2_id === null || tarefa.modelo_fallback_1_id !== null, {
        path: ["modelo_fallback_2_id"],
        message: "Escolha o fallback 1 antes do fallback 2.",
    })
    .refine(
        ({ modelo_primario_id, modelo_fallback_1_id, modelo_fallback_2_id }) => {
            const escolhidos = [modelo_primario_id, modelo_fallback_1_id, modelo_fallback_2_id].filter(
                (modeloId) => modeloId !== null,
            );

            return new Set(escolhidos).size === escolhidos.length;
        },
        { path: ["modelo_fallback_1_id"], message: "Cada modelo aparece uma vez só na cadeia." },
    );

export type DadosTarefaIa = z.infer<typeof esquemaTarefaIa>;

export const esquemaPromptIa = z.object({
    texto: z
        .string()
        .trim()
        .min(20, "Escreva as instruções do prompt.")
        .max(50_000, "Use até 50.000 caracteres no prompt."),
});

export type DadosPromptIa = z.infer<typeof esquemaPromptIa>;

export const esquemaCambioIa = z.object({
    fator_cambio: z
        .number("Informe o fator de câmbio.")
        .min(1, "O fator mínimo é 1 (só a PTAX).")
        .max(2, "O fator máximo é 2."),
});

export type DadosCambioIa = z.infer<typeof esquemaCambioIa>;

export const esquemaFiltrosCustosIa = z.object({
    mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Escolha o mês."),
});

export type FiltrosCustosIa = z.infer<typeof esquemaFiltrosCustosIa>;

const montarEsquemaLimite = (descricao: string) => {
    return z
        .number(`Informe o limite ${descricao}.`)
        .int("Informe o limite em centavos inteiros.")
        .min(100, "Use pelo menos R$ 1,00.")
        .max(100_000_000, "O máximo é R$ 1.000.000,00.");
};

/** Limites em centavos de real que disparam os alertas de gasto. */
export const esquemaLimitesAlertaIa = z.object({
    ia_limite_empresa_mes_centavos: montarEsquemaLimite("por cliente no mês"),
    ia_limite_dia_centavos: montarEsquemaLimite("do gasto total no dia"),
});

export type LimitesAlertaIa = z.infer<typeof esquemaLimitesAlertaIa>;
