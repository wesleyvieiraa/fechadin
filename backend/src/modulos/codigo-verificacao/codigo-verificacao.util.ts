import { randomInt } from "node:crypto";

import type { EsperaCodigo } from "@fechadin/shared";

import { redis } from "../../config/redis";
import { ErroApi } from "../../utils/erros";
import { limitarTentativas } from "../../utils/requisicao";
import { gerarHmac } from "../../utils/seguranca";

export const VALIDADE_CODIGO_SEGUNDOS = 10 * 60;
export const INTERVALO_REENVIO_SEGUNDOS = 2 * 60;

const MAXIMO_TENTATIVAS = 5;
const JANELA_ENVIOS_SEGUNDOS = 15 * 60;
const MAXIMO_ENVIOS_DESTINO = 5;
const MAXIMO_ENVIOS_IP = 20;

export const FinalidadeCodigo = {
    CADASTRO: "cadastro",
    LOGIN: "login",
    REDEFINIR_SENHA: "redefinir_senha",
} as const;

export type FinalidadeCodigo = (typeof FinalidadeCodigo)[keyof typeof FinalidadeCodigo];

const montarChave = (finalidade: FinalidadeCodigo, destino: string) =>
    `codigo_verificacao:${finalidade}:${gerarHmac(destino)}`;

/** Conta o pedido e lança 429 quando o IP pediu códigos demais na janela. */
export const limitarPedidosIp = async (ip: string) => {
    await limitarTentativas(`envio_codigo:ip:${ip}`, MAXIMO_ENVIOS_IP, JANELA_ENVIOS_SEGUNDOS);
};

/**
 * Reserva o envio para o destino e devolve quanto falta para o próximo. Lança 429 com `aguardar_segundos` enquanto a
 * reserva anterior da mesma finalidade não vence, ou 429 sem ele quando o destino passou do máximo da janela, que soma
 * todas as finalidades. A reserva fica só no Redis, criada numa operação atômica: dois pedidos juntos não passam.
 */
export const reservarEnvio = async (finalidade: FinalidadeCodigo, destino: string): Promise<EsperaCodigo> => {
    const chaveReserva = `${montarChave(finalidade, destino)}:reenvio`;
    const reservado = await redis.set(chaveReserva, "1", "EX", INTERVALO_REENVIO_SEGUNDOS, "NX");

    if (!reservado) {
        const restanteMs = await redis.pttl(chaveReserva);

        throw new ErroApi(
            429,
            "Já enviamos um código. Aguarde para pedir outro.",
            undefined,
            Math.max(1, Math.ceil(restanteMs / 1000)),
        );
    }

    try {
        await limitarTentativas(
            `envio_codigo:destino:${gerarHmac(destino)}`,
            MAXIMO_ENVIOS_DESTINO,
            JANELA_ENVIOS_SEGUNDOS,
        );
    } catch (erro) {
        await redis.del(chaveReserva);

        throw erro;
    }

    return { aguardar_segundos: INTERVALO_REENVIO_SEGUNDOS };
};

/** Gera o código de 6 dígitos e guarda só o hash; o código anterior da mesma finalidade deixa de valer. */
export const emitir = async (finalidade: FinalidadeCodigo, destino: string): Promise<string> => {
    const chave = montarChave(finalidade, destino);
    const codigo = String(randomInt(1_000_000)).padStart(6, "0");

    await redis.multi().set(chave, gerarHmac(codigo), "EX", VALIDADE_CODIGO_SEGUNDOS).del(`${chave}:tentativas`).exec();

    return codigo;
};

/** Confere e consome o código; lança 422 quando está errado, vencido, já usado ou com tentativas esgotadas. */
export const consumir = async (finalidade: FinalidadeCodigo, destino: string, codigo: string) => {
    const chave = montarChave(finalidade, destino);
    const chaveTentativas = `${chave}:tentativas`;
    const respostas = await redis
        .multi()
        .incr(chaveTentativas)
        .expire(chaveTentativas, VALIDADE_CODIGO_SEGUNDOS, "NX")
        .get(chave)
        .exec();

    const tentativas = Number(respostas?.[0]?.[1]);
    const hashGuardado = respostas?.[2]?.[1];
    const codigoCorreto = tentativas <= MAXIMO_TENTATIVAS && hashGuardado === gerarHmac(codigo);

    if (!codigoCorreto || (await redis.del(chave)) === 0) {
        throw new ErroApi(422, "Código incorreto ou vencido. Confira ou peça outro.");
    }
};
