import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ENDERECO_COBRANCA } from "../../utils/testes/endereco-cobranca";
import { criarProvedorAsaas } from "./asaas.adapter";
import type { ChamadaGateway } from "./registro-gateway.util";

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

const registrar = vi.fn<(chamada: ChamadaGateway) => void>();
const provedor = criarProvedorAsaas({ url: "https://asaas.test", chave: "chave", token_webhook: "segredo" }, registrar);
const buscar = vi.fn<typeof fetch>();

const responder = (corpo: object, status = 200) => buscar.mockResolvedValueOnce(Response.json(corpo, { status }));
const interpretar = (mudancas: object) => {
    return provedor.webhook.interpretar({ id: "evt_1", event: "X", payment: { ...COBRANCA, ...mudancas } })?.cobranca;
};

beforeEach(() => {
    buscar.mockReset();
    registrar.mockReset();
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
            cartao_token: null,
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

    it("manda o endereço de quem paga", async () => {
        responder({ id: "cus_1" });

        await provedor.salvarCliente({
            id: null,
            referencia: "empresa-1",
            nome: "Ana",
            documento: "52998224725",
            endereco: ENDERECO_COBRANCA,
        });

        expect(JSON.parse(buscar.mock.calls[0]![1]!.body as string)).toMatchObject({
            postalCode: "84010000",
            address: "Rua das Flores",
            addressNumber: "10",
            complement: "",
            province: "Centro",
        });
    });

    it("tokeniza o cartão e troca a recusa por uma mensagem para a pessoa", async () => {
        const dados = {
            cliente_id: "cus_1",
            email: "ana@empresa.test",
            ip: "203.0.113.7",
            cartao: {
                numero: "4539656048392220",
                nome: "ANA PAULA",
                validade: "12/30",
                codigo_seguranca: "123",
                documento: "52998224725",
                telefone: "42999991234",
                cep: "84010000",
                numero_endereco: "10",
            },
        };

        responder({ creditCardToken: "tok_1", creditCardNumber: "2220", creditCardBrand: "VISA" });

        expect(await provedor.tokenizarCartao(dados)).toEqual({ token: "tok_1", bandeira: "VISA", final: "2220" });
        expect(JSON.parse(buscar.mock.calls[0]![1]!.body as string)).toMatchObject({
            creditCard: { expiryMonth: "12", expiryYear: "2030" },
            remoteIp: "203.0.113.7",
        });

        responder({ errors: [{ code: "invalid_action" }] }, 400);

        await expect(provedor.tokenizarCartao(dados)).rejects.toMatchObject({ status: 422 });
    });

    it("não trata como recusa a cobrança que já estava paga", async () => {
        responder({ errors: [{ code: "invalid_action" }] }, 400);
        responder({ ...COBRANCA, status: "CONFIRMED" });

        expect(await provedor.pagarComCartao("pay_1", "tok_1")).toMatchObject({ status: "paga" });

        responder({ errors: [{ code: "invalid_action" }] }, 400);
        responder(COBRANCA);

        await expect(provedor.pagarComCartao("pay_1", "tok_1")).rejects.toMatchObject({ status: 422 });
    });

    it("volta para o pagamento manual quando a assinatura não aceita o cartão", async () => {
        responder({ id: "sub_1" });
        responder({ errors: [{ code: "invalid_action" }] }, 400);
        responder({ id: "sub_1" });

        await expect(provedor.definirCartaoAssinatura("sub_1", "tok_1")).rejects.toMatchObject({ status: 422 });

        const formas = [0, 2].map((i) => JSON.parse(buscar.mock.calls[i]![1]!.body as string).billingType);

        expect(formas).toEqual(["CREDIT_CARD", "UNDEFINED"]);
    });

    it("monta o QR Code do Pix como imagem", async () => {
        responder({ encodedImage: "QUJD", payload: "00020126" });

        expect(await provedor.buscarPix("pay_1")).toEqual({
            codigo: "00020126",
            imagem: "data:image/png;base64,QUJD",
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
            provedor.salvarCliente({
                id: null,
                referencia: "x",
                nome: "Ana",
                documento: "1",
                endereco: ENDERECO_COBRANCA,
            }),
        ).rejects.toMatchObject({ status: 502, cause: "Asaas respondeu 400 invalid_cpf em POST." });

        responder({}, 404);

        await expect(provedor.cancelarCobranca("pay_1")).resolves.toBeUndefined();
    });

    it("registra toda chamada, com a cobrança, a recusa e a falta de resposta", async () => {
        const cobranca = {
            cliente_id: "cus_1",
            referencia: "empresa-1",
            descricao: "Pacote",
            valor_centavos: 1000,
            vencimento: "2026-12-19",
        };

        responder(COBRANCA);
        await provedor.criarCobranca(cobranca);
        responder({ errors: [{ code: "invalid_creditCard" }] }, 400);
        responder(COBRANCA);
        await expect(provedor.pagarComCartao("pay_1", "tok_1")).rejects.toMatchObject({ status: 422 });
        buscar.mockRejectedValueOnce(new DOMException("tempo", "TimeoutError"));
        await expect(provedor.buscarPix("pay_1")).rejects.toMatchObject({ status: 502 });

        expect(registrar.mock.calls.map(([chamada]) => chamada)).toMatchObject([
            { operacao: "criar_cobranca", provedor_cobranca_id: "pay_1", status_http: 200, erro: null },
            { operacao: "pagar_com_cartao", status_http: 400, erro: "invalid_creditCard" },
            { operacao: "consultar_cobranca", metodo: "GET", caminho: "/payments/pay_1", status_http: 200 },
            { operacao: "gerar_pix", provedor_cobranca_id: "pay_1", status_http: null, erro: "TimeoutError" },
        ]);
        expect(JSON.stringify(registrar.mock.calls)).not.toContain('"access_token"');
    });
});
