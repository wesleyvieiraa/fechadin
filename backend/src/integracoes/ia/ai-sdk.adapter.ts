import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import {
    APICallError,
    embedMany,
    generateText,
    type LanguageModel,
    type LanguageModelUsage,
    NoObjectGeneratedError,
    Output,
    type Schema,
    transcribe,
} from "ai";
import type { z } from "zod";

import * as EsquemaAnthropicUtil from "./esquema-anthropic.util";
import { CONSUMO_ZERO, type ConsumoIa, ErroIa, type PedidoIa, type ProvedorIa } from "./ia";

type OpcoesProvedor = NonNullable<Parameters<typeof generateText>[0]["providerOptions"]>;

type ConfiguracaoAdapter = {
    criarModelo: (modelo: string) => LanguageModel;
    /** Vai junto das instruções, para o provedor guardar essa parte em cache. */
    opcoes_instrucoes?: OpcoesProvedor;
    opcoes_chamada?: OpcoesProvedor;
    /** Ajusta o schema ao que o provedor aceita; a saída continua no formato original. */
    adaptar_esquema?: <Esquema extends z.ZodType>(esquema: Esquema) => Schema<z.infer<Esquema>>;
};

const ERROS_DEMORA = ["AbortError", "TimeoutError"];
const STATUS_REQUISICAO = [400, 413, 422];
const STATUS_TEMPORARIOS = [408, 409, 429];
/** A Anthropic responde 400 também quando a conta está sem créditos. */
const AVISO_SEM_CREDITO = /credit balance is too low/i;

const extrairConsumo = (uso: LanguageModelUsage | undefined): ConsumoIa => {
    const { cacheReadTokens = 0, cacheWriteTokens = 0, noCacheTokens } = uso?.inputTokenDetails ?? {};

    return {
        tokens_entrada: noCacheTokens ?? (uso?.inputTokens ?? 0) - cacheReadTokens - cacheWriteTokens,
        tokens_saida: uso?.outputTokens ?? 0,
        tokens_cache: cacheReadTokens,
        tokens_escrita_cache: cacheWriteTokens,
        segundos_audio: 0,
    };
};

export const converterErro = (erro: unknown): ErroIa => {
    if (NoObjectGeneratedError.isInstance(erro)) {
        const consumo = extrairConsumo(erro.usage);

        return erro.finishReason === "content-filter"
            ? new ErroIa("indisponivel", { codigo: "recusa", consumo })
            : new ErroIa("formato", {
                  codigo: erro.finishReason === "length" ? "saida_cortada" : "fora_do_schema",
                  consumo,
                  detalhe: erro.cause instanceof Error ? erro.cause.message : erro.message,
              });
    }

    if (APICallError.isInstance(erro)) {
        const status = erro.statusCode;
        const codigo = String(status ?? "sem_resposta");

        if (status === undefined || status >= 500 || STATUS_TEMPORARIOS.includes(status)) {
            return new ErroIa("temporario", { codigo });
        }

        if (AVISO_SEM_CREDITO.test(erro.responseBody ?? erro.message)) {
            return new ErroIa("indisponivel", { codigo: "sem_credito" });
        }

        return new ErroIa(STATUS_REQUISICAO.includes(status) ? "requisicao" : "indisponivel", { codigo });
    }

    if (erro instanceof Error && ERROS_DEMORA.includes(erro.name)) {
        return new ErroIa("temporario", { codigo: "demora" });
    }

    return new ErroIa("indisponivel", { codigo: erro instanceof Error ? erro.name : "desconhecido" });
};

const criarGerarObjeto = (configuracao: ConfiguracaoAdapter) => {
    const { criarModelo, opcoes_instrucoes, opcoes_chamada, adaptar_esquema } = configuracao;

    return async <Esquema extends z.ZodType>(pedido: PedidoIa<Esquema>) => {
        const imagens = (pedido.entrada.imagens ?? []).flatMap(({ conteudo, mime }, i) => [
            { type: "text" as const, text: `Imagem ${i + 1}:` },
            { type: "file" as const, data: conteudo, mediaType: mime },
        ]);

        try {
            const { output, usage, response } = await generateText({
                model: criarModelo(pedido.modelo),
                instructions: { role: "system", content: pedido.instrucoes, providerOptions: opcoes_instrucoes },
                messages: [{ role: "user", content: [...imagens, { type: "text", text: pedido.entrada.texto }] }],
                output: Output.object({ schema: adaptar_esquema?.(pedido.esquema) ?? pedido.esquema }),
                reasoning: pedido.raciocinio,
                maxOutputTokens: pedido.maximo_tokens,
                maxRetries: 0,
                abortSignal: AbortSignal.timeout(pedido.tempo_limite_ms),
                providerOptions: opcoes_chamada,
            });

            return {
                saida: output as z.infer<Esquema>,
                consumo: extrairConsumo(usage),
                requisicao_id: response.id ?? null,
            };
        } catch (erro) {
            throw converterErro(erro);
        }
    };
};

export const criarProvedorAnthropic = (chave: string): ProvedorIa => ({
    gerarObjeto: criarGerarObjeto({
        criarModelo: createAnthropic({ apiKey: chave }),
        opcoes_instrucoes: { anthropic: { cacheControl: { type: "ephemeral" } } },
        adaptar_esquema: EsquemaAnthropicUtil.adaptar,
    }),
});

export const criarProvedorOpenai = (chave: string): ProvedorIa => {
    const openai = createOpenAI({ apiKey: chave });

    return {
        // Sem `store: false`, a OpenAI guarda a conversa por 30 dias.
        gerarObjeto: criarGerarObjeto({ criarModelo: openai, opcoes_chamada: { openai: { store: false } } }),
        transcrever: async ({ modelo, instrucoes, audio, tempo_limite_ms }) => {
            try {
                const { text, durationInSeconds } = await transcribe({
                    model: openai.transcription(modelo),
                    audio,
                    maxRetries: 0,
                    abortSignal: AbortSignal.timeout(tempo_limite_ms),
                    providerOptions: { openai: { prompt: instrucoes } },
                });

                return {
                    saida: text,
                    consumo: { ...CONSUMO_ZERO, segundos_audio: durationInSeconds ?? 0 },
                    requisicao_id: null,
                };
            } catch (erro) {
                throw converterErro(erro);
            }
        },
        gerarEmbeddings: async ({ modelo, textos, dimensoes, tempo_limite_ms }) => {
            try {
                const { embeddings, usage } = await embedMany({
                    model: openai.embedding(modelo),
                    values: textos,
                    maxRetries: 0,
                    abortSignal: AbortSignal.timeout(tempo_limite_ms),
                    providerOptions: { openai: { dimensions: dimensoes } },
                });

                return {
                    saida: embeddings,
                    consumo: { ...CONSUMO_ZERO, tokens_entrada: usage.tokens },
                    requisicao_id: null,
                };
            } catch (erro) {
                throw converterErro(erro);
            }
        },
    };
};
