import { randomInt } from "node:crypto";

import { redis } from "../../config/redis";
import { ErroApi } from "../../utils/erros";
import { limitarTentativas } from "../../utils/requisicao";
import { gerarHmac } from "../../utils/seguranca";

export const VALIDADE_CODIGO_SEGUNDOS = 10 * 60;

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

/** Lança 429 quando o destino (número ou e-mail) ou o IP pediu códigos demais na janela, somando todas as finalidades. */
export const limitarEnvioCodigo = async (destino: string, ip: string) => {
    await limitarTentativas(`envio_codigo:ip:${ip}`, MAXIMO_ENVIOS_IP, JANELA_ENVIOS_SEGUNDOS);
    await limitarTentativas(
        `envio_codigo:destino:${gerarHmac(destino)}`,
        MAXIMO_ENVIOS_DESTINO,
        JANELA_ENVIOS_SEGUNDOS,
    );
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
