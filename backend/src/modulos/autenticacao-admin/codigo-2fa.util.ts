import { NOME_PRODUTO } from "@fechadin/shared";
import { Secret, TOTP } from "otpauth";

import { redis } from "../../config/redis";

const PERIODO_SEGUNDOS = 30;
const PERIODOS_TOLERADOS = 1;
const VALIDADE_CODIGO_USADO_SEGUNDOS = PERIODO_SEGUNDOS * (2 * PERIODOS_TOLERADOS + 1);

const criarTotp = (segredo: string, email = "") => {
    return new TOTP({
        issuer: `${NOME_PRODUTO} Admin`,
        label: email,
        secret: Secret.fromBase32(segredo),
        period: PERIODO_SEGUNDOS,
    });
};

/** Segredo novo em base32, no formato lido pelos aplicativos autenticadores. */
export const gerarSegredo = (): string => new Secret({ size: 20 }).base32;

/** URL `otpauth://` para o QR Code do aplicativo autenticador. */
export const montarUrl = (segredo: string, email: string): string => criarTotp(segredo, email).toString();

export const gerarCodigo = (segredo: string): string => criarTotp(segredo).generate();

/** Confere o código, aceitando um período de diferença de relógio para cada lado. */
export const conferir = (segredo: string, codigo: string): boolean => {
    return criarTotp(segredo).validate({ token: codigo, window: PERIODOS_TOLERADOS }) !== null;
};

/** Marca o código como usado; devolve `false` quando ele já tinha sido usado pelo mesmo administrador. */
export const consumir = async (administradorId: string, codigo: string): Promise<boolean> => {
    const chave = `codigo_2fa_usado:${administradorId}:${codigo}`;
    const resposta = await redis.set(chave, "1", "EX", VALIDADE_CODIGO_USADO_SEGUNDOS, "NX");

    return resposta === "OK";
};
