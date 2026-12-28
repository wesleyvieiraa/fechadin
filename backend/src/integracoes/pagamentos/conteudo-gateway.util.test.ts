import { describe, expect, it } from "vitest";

import { OCULTO, ocultarDados } from "./conteudo-gateway.util";

describe("conteúdo do registro do gateway", () => {
    it("não deixa passar nada do cartão nem dado pessoal inteiro", () => {
        const enviado = {
            customer: "cus_1",
            creditCard: {
                holderName: "ANA PAULA",
                number: "4539656048392220",
                expiryMonth: "12",
                expiryYear: "2030",
                ccv: "987",
            },
            creditCardHolderInfo: { email: "ana@empresa.test", cpfCnpj: "52998224725", phone: "42999991234" },
            creditCardToken: "tok_secreto",
            remoteIp: "203.0.113.7",
        };
        const limpo = ocultarDados(enviado);
        const texto = JSON.stringify(limpo);

        for (const segredo of [
            "4539656048392220",
            "2220",
            "987",
            "ANA",
            "ana@",
            "529982247",
            "99999",
            "tok_",
            "203.",
        ]) {
            expect(texto).not.toContain(segredo);
        }

        expect(limpo).toMatchObject({
            customer: "cus_1",
            creditCard: { number: OCULTO, ccv: OCULTO },
            creditCardHolderInfo: { cpfCnpj: "***25", phone: "***1234" },
        });
    });

    it("mantém o que explica a cobrança e oculta campo desconhecido", () => {
        expect(
            ocultarDados({
                data: [{ id: "pay_1", value: 39.9, status: "PENDING", novoCampo: "x", deleted: false }],
                errors: [{ code: "invalid_cpf", description: "CPF 529.982.247-25 de ana@empresa.test inválido" }],
            }),
        ).toEqual({
            data: [{ id: "pay_1", value: 39.9, status: "PENDING", novoCampo: OCULTO, deleted: false }],
            errors: [{ code: "invalid_cpf", description: `CPF ${OCULTO} de ${OCULTO} inválido` }],
        });
        expect(ocultarDados(null)).toBeNull();
        expect(ocultarDados("texto solto")).toBe(OCULTO);
    });
});
