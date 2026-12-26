import { createVerify, generateKeyPairSync } from "node:crypto";

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { env } from "../../config/env";
import { provedorBuscaGoogle } from "./google.adapter";

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const PERIODO = { inicio: "2026-12-01", fim: "2026-12-26" };
const buscar = vi.fn<typeof fetch>();

beforeAll(() => {
    env.SEARCH_CONSOLE_EMAIL = "blog@projeto.iam.gserviceaccount.com";
    // Como fica no .env: uma linha só, com \n escrito.
    env.SEARCH_CONSOLE_CHAVE_PRIVADA = privateKey
        .export({ type: "pkcs8", format: "pem" })
        .toString()
        .replaceAll("\n", "\\n");
    env.SEARCH_CONSOLE_PROPRIEDADE = "sc-domain:fechadin.com.br";
    vi.stubGlobal("fetch", buscar);
});

afterEach(() => {
    buscar.mockReset();
});

afterAll(() => {
    env.SEARCH_CONSOLE_EMAIL = "";
    env.SEARCH_CONSOLE_CHAVE_PRIVADA = "";
    env.SEARCH_CONSOLE_PROPRIEDADE = "";
    vi.unstubAllGlobals();
});

describe("provedorBuscaGoogle", () => {
    it("assina o pedido do token e lê as páginas por dia", async () => {
        buscar.mockResolvedValueOnce(Response.json({ access_token: "acesso", expires_in: 3600 })).mockResolvedValueOnce(
            Response.json({
                rows: [
                    {
                        keys: ["https://fechadin.com.br/blog/pintura/", "2026-12-20"],
                        clicks: 2,
                        impressions: 40,
                        position: 6.5,
                    },
                ],
            }),
        );

        expect(await provedorBuscaGoogle.buscarPaginas(PERIODO, "/blog/")).toEqual([
            { caminho: "/blog/pintura/", dia: "2026-12-20", cliques: 2, impressoes: 40, posicao: 6.5 },
        ]);

        const corpo = buscar.mock.calls[0]![1]!.body as URLSearchParams;
        const [cabecalho, dados, assinatura] = corpo.get("assertion")!.split(".") as [string, string, string];
        const valida = createVerify("RSA-SHA256")
            .update(`${cabecalho}.${dados}`)
            .verify(publicKey, assinatura, "base64url");

        expect(valida).toBe(true);
        expect(JSON.parse(Buffer.from(dados, "base64url").toString())).toMatchObject({
            iss: env.SEARCH_CONSOLE_EMAIL,
            scope: "https://www.googleapis.com/auth/webmasters.readonly",
        });
        expect(String(buscar.mock.calls[1]![0])).toContain("sc-domain%3Afechadin.com.br");
    });

    it("aproveita o token e aceita resposta sem linhas", async () => {
        buscar.mockResolvedValue(Response.json({ responseAggregationType: "byProperty" }));

        expect(await provedorBuscaGoogle.buscarTermos(PERIODO)).toEqual([]);
        expect(buscar).toHaveBeenCalledTimes(1);
    });

    it("lança o erro sem a credencial", async () => {
        buscar.mockResolvedValue(new Response("{}", { status: 403 }));

        await expect(provedorBuscaGoogle.buscarTermos(PERIODO)).rejects.toThrow("erro 403");
    });
});
