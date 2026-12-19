import { APICallError } from "ai";
import { describe, expect, it } from "vitest";

import { converterErro } from "./ai-sdk.adapter";

const criarErro = (statusCode: number, mensagem = "") => {
    return new APICallError({
        message: "falhou",
        url: "https://ia.test",
        requestBodyValues: {},
        statusCode,
        responseBody: JSON.stringify({ error: { message: mensagem } }),
    });
};

describe("converterErro", () => {
    it("separa o que repete, o que para e o que troca de provedor", () => {
        expect(converterErro(criarErro(529))).toMatchObject({ tipo: "temporario", codigo: "529" });
        expect(converterErro(criarErro(400, "invalid schema"))).toMatchObject({ tipo: "requisicao", codigo: "400" });
        expect(converterErro(criarErro(401))).toMatchObject({ tipo: "indisponivel", codigo: "401" });
    });

    it("trata a conta sem créditos como provedor indisponível", () => {
        expect(converterErro(criarErro(400, "Your credit balance is too low to access the API."))).toMatchObject({
            tipo: "indisponivel",
            codigo: "sem_credito",
        });
    });
});
