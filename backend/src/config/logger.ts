import { mascararTelefonesNoTexto } from "@fechadin/shared";
import { pino, type LoggerOptions } from "pino";

import { buscarContexto } from "../utils/contexto-execucao";
import { env } from "./env";

/**
 * Opções do logger único, separadas para os testes. A linha pronta passa pela máscara de telefones antes de ser
 * escrita: vale para a mensagem, o objeto, o erro e a URL da requisição, venha o número de onde vier.
 */
export const OPCOES_LOGGER: LoggerOptions = {
    level: env.LOG_LEVEL,
    mixin: (_objeto, _nivel, instancia) => {
        const contexto = buscarContexto();

        if (!contexto) {
            return {};
        }

        const bindings = instancia.bindings();

        return Object.fromEntries(
            Object.entries(contexto).filter(([chave, valor]) => valor !== undefined && !(chave in bindings)),
        );
    },
    hooks: { streamWrite: mascararTelefonesNoTexto },
};

/**
 * Logger único do processo; a API o entrega ao Fastify. Cada linha recebe `request_id`, `job_id`, `fila`, `job` e
 * `empresa_id` do contexto em execução, sem repetir o que o logger filho já carrega nos bindings.
 */
export const logger = pino(OPCOES_LOGGER);
