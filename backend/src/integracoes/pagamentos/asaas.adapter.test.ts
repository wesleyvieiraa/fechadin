import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { criarProvedorAsaas } from "./asaas.adapter";

const COBRANCA = {
    id: "pay_1",
    subscription: "sub_1",
    externalReference: "empresa-1",
    status: "PENDING",
    value: 39.9,
    dueDate: "2026-12-19",
    clientPaymentDate: null,
    paymentDate: null,
    invoiceUrl: "https://sandbox.asaas.com/i/1",
    deleted: false,
};

const provedor = criarProvedorAsaas({ url: "https://asaas.test", chave: "chave", token_webhook: "segredo" });
const buscar = vi.fn<typeof fetch>();

const responder = (corpo: object, status = 200) => buscar.mockResolvedValueOnce(Response.json(corpo, { status }));
const interpretar = (mudancas: object) => {
    return provedor.webhook.interpretar({ id: "evt_1", event: "X", payment: { ...COBRANCA, ...mudancas } })?.cobranca;
};

beforeEach(() => {
    buscar.mockReset();
    vi.stubGlobal("fetch", buscar);
});

afterEach(() => vi.unstubAllGlobals());

describe("Asaas", () => {
    it("cria a assinatura em reais e devolve as cobranças em centavos", async () => {
        responder({ id: "sub_1" });
        responder({ data: [COBRANCA] });

        const resultado = await provedor.criarAssinatura({
            cliente_id: "cus_1",
            referencia: "empresa-1",
            descricao: "Plano Essencial",
            valor_centavos: 3990,
            ciclo: "mensal",
            primeiro_vencimento: "2026-12-19",
        });

        expect(String(buscar.mock.calls[0]![0])).toBe("https://asaas.test/v3/subscriptions");
        expect(JSON.parse(buscar.mock.calls[0]![1]!.body as string)).toMatchObject({
            value: 39.9,
            cycle: "MONTHLY",
            billingType: "UNDEFINED",
        });
        expect(resultado).toEqual({
            id: "sub_1",
            cobrancas: [
                {
                    id: "pay_1",
                    assinatura_id: "sub_1",
                    referencia: "empresa-1",
                    status: "pendente",
                    valor_centavos: 3990,
                    vencimento: "2026-12-19",
                    pago_em: null,
                    url_pagamento: "https://sandbox.asaas.com/i/1",
                },
            ],
        });
    });

    it("converte os estados da cobrança", () => {
        expect(interpretar({ status: "OVERDUE" })?.status).toBe("pendente");
        expect(interpretar({ deleted: true })?.status).toBe("cancelada");
        expect(interpretar({ status: "RECEIVED_IN_CASH", paymentDate: "2026-12-18" })).toMatchObject({
            status: "paga",
            pago_em: "2026-12-18",
        });
        expect(interpretar({ status: "REFUNDED" })?.status).toBe("estornada");
        expect(provedor.webhook.interpretar({ id: "evt_2", event: "TRANSFER_DONE" })).toBeNull();
    });

    it("só aceita o webhook com o token cadastrado", () => {
        expect(provedor.webhook.conferir({ "asaas-access-token": "segredo" })).toBe(true);
        expect(provedor.webhook.conferir({ "asaas-access-token": "outro" })).toBe(false);
        expect(provedor.webhook.conferir({})).toBe(false);
    });

    it("esconde o texto do erro e aceita cancelar o que não existe mais", async () => {
        responder({ errors: [{ code: "invalid_cpf", description: "CPF 123 inválido" }] }, 400);

        await expect(
            provedor.salvarCliente({ id: null, referencia: "x", nome: "Ana", documento: "1" }),
        ).rejects.toMatchObject({ status: 502, cause: "Asaas respondeu 400 invalid_cpf em POST." });

        responder({}, 404);

        await expect(provedor.cancelarCobranca("pay_1")).resolves.toBeUndefined();
    });
});
