import { describe, expect, it } from "vitest";

import { criarApp } from "../app";
import { buscarContexto, complementarContexto, executarComContexto } from "./contexto-execucao";

describe("contexto de execução", () => {
    it("chega ao handler depois da leitura do corpo, com o mesmo request_id do cabeçalho", async () => {
        const app = await criarApp();

        app.post("/teste-contexto", async () => {
            await new Promise((resolver) => setTimeout(resolver, 5));
            complementarContexto({ empresa_id: "empresa-teste" });

            return buscarContexto();
        });

        const resposta = await app.inject({ method: "POST", url: "/teste-contexto", payload: { campo: "valor" } });

        expect(resposta.json()).toEqual({
            request_id: resposta.headers["x-request-id"],
            empresa_id: "empresa-teste",
        });

        await app.close();
    });

    it("isola contextos simultâneos", async () => {
        const lerDepois = async () => {
            await new Promise((resolver) => setTimeout(resolver, 5));

            return buscarContexto()?.job_id;
        };

        const ids = await Promise.all([
            executarComContexto({ job_id: "1" }, lerDepois),
            executarComContexto({ job_id: "2" }, lerDepois),
        ]);

        expect(ids).toEqual(["1", "2"]);
        expect(buscarContexto()).toBeUndefined();
    });
});
