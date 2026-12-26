import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { env } from "../../config/env";
import { provedorGithub } from "./github.adapter";

const buscar = vi.fn<typeof fetch>();

beforeEach(() => {
    env.GITHUB_PUBLICACAO_TOKEN = "token-secreto";
    env.GITHUB_REPOSITORIO = "dono/repositorio";
    vi.stubGlobal("fetch", buscar);
});

afterEach(() => {
    env.GITHUB_PUBLICACAO_TOKEN = "";
    env.GITHUB_REPOSITORIO = "";
    buscar.mockReset();
    vi.unstubAllGlobals();
});

describe("provedorGithub", () => {
    it("dispara o workflow da landing e devolve a hora do GitHub", async () => {
        buscar.mockResolvedValue(
            new Response(null, { status: 204, headers: { date: "Sat, 26 Dec 2026 15:00:00 GMT" } }),
        );

        expect(await provedorGithub.disparar()).toEqual(new Date("2026-12-26T15:00:00Z"));

        const [url, opcoes] = buscar.mock.calls[0]!;

        expect(url).toBe("https://api.github.com/repos/dono/repositorio/actions/workflows/landing.yml/dispatches");
        expect(opcoes).toMatchObject({ method: "POST", body: '{"ref":"main"}' });
    });

    it("pega a primeira execução a partir do disparo", async () => {
        const execucoes = [
            { id: 9, status: "queued", conclusion: null },
            { id: 8, status: "completed", conclusion: "success" },
        ];

        buscar.mockResolvedValue(Response.json({ workflow_runs: execucoes }));

        const desde = new Date("2026-12-26T15:00:00.500Z");

        expect(await provedorGithub.buscarExecucao({ id: null, desde })).toEqual({ id: "8", situacao: "concluida" });
        expect(decodeURIComponent(String(buscar.mock.calls[0]![0]))).toContain("created=>=2026-12-26T15:00:00Z");
    });

    it.each([
        ["in_progress", null, "em_andamento"],
        ["completed", "failure", "falhou"],
        ["completed", "timed_out", "falhou"],
        ["completed", "cancelled", "cancelada"],
    ])("traduz %s/%s para %s", async (status, conclusion, situacao) => {
        buscar.mockResolvedValue(Response.json({ id: 5, status, conclusion }));

        expect(await provedorGithub.buscarExecucao({ id: "5", desde: new Date() })).toEqual({ id: "5", situacao });
    });

    it("explica a recusa sem mostrar o token", async () => {
        buscar.mockResolvedValue(new Response("{}", { status: 403 }));

        const erro = await provedorGithub.disparar().catch((falha: Error) => falha);

        expect(String(erro)).toContain("escrita em Actions");
        expect(String(erro)).not.toContain("token-secreto");
    });
});
