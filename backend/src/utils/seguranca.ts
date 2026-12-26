import {
    createCipheriv,
    createDecipheriv,
    createHash,
    createHmac,
    randomBytes,
    randomInt,
    timingSafeEqual,
} from "node:crypto";

import { hash, verify } from "@node-rs/argon2";

import { env } from "../config/env";

const ALGORITMO_CIFRA = "aes-256-gcm";
const TAMANHO_IV_BYTES = 12;
const CHAVE_CIFRA = Buffer.from(env.ENCRYPTION_KEY, "hex");

/** Token aleatório de 32 bytes em base64url. */
export const gerarToken = (): string => randomBytes(32).toString("base64url");

/** Sem caracteres que se confundem na leitura, como 0 e O ou 1 e l. */
const ALFABETO_SENHA = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TAMANHO_SENHA_PROVISORIA = 12;

export const gerarSenhaProvisoria = (): string => {
    return Array.from({ length: TAMANHO_SENHA_PROVISORIA }, () => {
        return ALFABETO_SENHA[randomInt(ALFABETO_SENHA.length)];
    }).join("");
};

export const gerarHashSha256 = (texto: string): string => createHash("sha256").update(texto).digest("hex");

/** Hash com chave, para valores curtos que um SHA-256 simples deixaria descobrir por tentativa. */
export const gerarHmac = (texto: string): string => createHmac("sha256", CHAVE_CIFRA).update(texto).digest("hex");

/** Compara em tempo constante. */
export const conferirHmac = (texto: string, assinatura: string): boolean => {
    const esperada = Buffer.from(gerarHmac(texto));
    const recebida = Buffer.from(assinatura);

    return esperada.length === recebida.length && timingSafeEqual(esperada, recebida);
};

/** Hash Argon2id (padrão da lib) com sal embutido no resultado. */
export const gerarHashSenha = (senha: string): Promise<string> => hash(senha);

export const conferirSenha = (senhaHash: string, senha: string): Promise<boolean> => verify(senhaHash, senha);

/** Cifra com AES-256-GCM; devolve `iv.etiqueta.conteudo`, cada parte em base64url. */
export const cifrar = (texto: string): string => {
    const iv = randomBytes(TAMANHO_IV_BYTES);
    const cifra = createCipheriv(ALGORITMO_CIFRA, CHAVE_CIFRA, iv);
    const conteudo = Buffer.concat([cifra.update(texto, "utf8"), cifra.final()]);

    return [iv, cifra.getAuthTag(), conteudo].map((parte) => parte.toString("base64url")).join(".");
};

/** Reverte `cifrar`; lança erro quando o conteúdo foi alterado ou a chave é outra. */
export const decifrar = (textoCifrado: string): string => {
    const [iv, etiqueta, conteudo] = textoCifrado.split(".").map((parte) => Buffer.from(parte, "base64url"));

    if (!iv || !etiqueta || !conteudo) {
        throw new Error("Texto cifrado em formato inválido.");
    }

    const decifra = createDecipheriv(ALGORITMO_CIFRA, CHAVE_CIFRA, iv, { authTagLength: 16 });

    decifra.setAuthTag(etiqueta);

    return Buffer.concat([decifra.update(conteudo), decifra.final()]).toString("utf8");
};
