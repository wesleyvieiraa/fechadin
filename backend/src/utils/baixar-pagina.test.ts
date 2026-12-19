import { describe, expect, it } from "vitest";

import { baixarPagina, ehIpPublico } from "./baixar-pagina";

describe("ehIpPublico", () => {
    it("recusa rede interna, metadados da nuvem e endereços que apontam para eles", () => {
        const internos = [
            "127.0.0.1",
            "10.0.0.5",
            "172.20.1.1",
            "192.168.0.1",
            "169.254.169.254",
            "100.64.0.1",
            "0.0.0.0",
            "255.255.255.255",
            "::1",
            "::ffff:127.0.0.1",
            "fd00::1",
            "fe80::1",
            "64:ff9b::a00:1",
            "2002:7f00:1::",
            "texto",
        ];

        expect(internos.filter(ehIpPublico)).toEqual([]);
        expect(["8.8.8.8", "200.160.2.3", "2606:4700::1111"].every(ehIpPublico)).toBe(true);
    });
});

describe("baixarPagina", () => {
    it("recusa antes de conectar o que não é página da internet", async () => {
        const recusados = [
            "file:///etc/passwd",
            "http://127.0.0.1/",
            "http://2130706433/",
            "http://[::1]/",
            "http://localhost/",
            "http://example.com:5434/",
        ];

        for (const url of recusados) {
            await expect(baixarPagina(url), url).rejects.toThrow("Endereço não permitido.");
        }
    });
});
