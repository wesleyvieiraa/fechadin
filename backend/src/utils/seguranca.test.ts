import { describe, expect, it } from "vitest";

import { cifrar, conferirSenha, decifrar, gerarHashSenha, gerarToken } from "./seguranca";

describe("cifrar e decifrar", () => {
    it("recupera o texto original e gera um resultado diferente a cada chamada", () => {
        const textoCifrado = cifrar("segredo");

        expect(textoCifrado).not.toContain("segredo");
        expect(cifrar("segredo")).not.toBe(textoCifrado);
        expect(decifrar(textoCifrado)).toBe("segredo");
    });

    it("rejeita conteúdo adulterado", () => {
        const [iv, etiqueta] = cifrar("segredo").split(".");
        const [, , outroConteudo] = cifrar("outro segredo").split(".");

        expect(() => decifrar([iv, etiqueta, outroConteudo].join("."))).toThrow();
    });
});

describe("senha", () => {
    it("usa Argon2id e só confere a senha correta", async () => {
        const senhaHash = await gerarHashSenha("senha-de-teste");

        expect(senhaHash).toMatch(/^\$argon2id\$/);
        expect(await conferirSenha(senhaHash, "senha-de-teste")).toBe(true);
        expect(await conferirSenha(senhaHash, "senha-errada")).toBe(false);
    });
});

describe("gerarToken", () => {
    it("devolve 32 bytes em base64url", () => {
        expect(gerarToken()).toMatch(/^[\w-]{43}$/);
    });
});
