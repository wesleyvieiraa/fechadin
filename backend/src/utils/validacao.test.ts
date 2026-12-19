import { describe, expect, it } from "vitest";
import { z } from "zod";

import { ErroApi } from "./erros";
import { validarRequest } from "./validacao";

const esquemaTeste = z.object({
    nome: z.string().min(1, "Informe o nome."),
    total_centavos: z.number().int(),
});

describe("validarRequest", () => {
    it("devolve os dados validados", () => {
        const dados = validarRequest(esquemaTeste, { nome: "Porta", total_centavos: 50000 });

        expect(dados).toEqual({ nome: "Porta", total_centavos: 50000 });
    });

    it("lança ErroApi 422 com as mensagens de validação", () => {
        const executar = () => validarRequest(esquemaTeste, { nome: "", total_centavos: 10 });

        expect(executar).toThrow(ErroApi);

        try {
            executar();
        } catch (erro) {
            expect((erro as ErroApi).status).toBe(422);
            expect((erro as ErroApi).mensagens).toEqual(["Informe o nome."]);
        }
    });
});
