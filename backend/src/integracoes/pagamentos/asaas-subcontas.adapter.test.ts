import type { DadosAtivarRecebimento } from "@fechadin/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { criarProvedorSubcontasAsaas } from "./asaas-subcontas.adapter";
import { ErroRecebimento } from "./subcontas";

const COBRANCA = {
    id: "pay_1",
    installment: null,
    externalReference: "cobranca-1",
    status: "PENDING",
    dueDate: "2027-01-10",
    invoiceUrl: "https://asaas.test/i/1",
};
const CONTA: Omit<DadosAtivarRecebimento, "aceite"> = {
    nome: "Ana Paula",
    documento: "52998224725",
    data_nascimento: "1990-05-10",
    tipo_empresa: null,
    email: "ana@teste.com",
    celular: "42999995678",
    renda_mensal_centavos: 500_050,
    cep: "84010000",
    logradouro: "Rua A",
    numero: "10",
    complemento: "",
    bairro: "Centro",
    cidade: "Ponta Grossa",
    uf: "PR",
};

const buscar = vi.fn<typeof fetch>();
const criar = (url = "https://asaas.test") => criarProvedorSubcontasAsaas({ url, chave: "principal" }, vi.fn());

const responder = (corpo: object, status = 200) => buscar.mockResolvedValueOnce(Response.json(corpo, { status }));
const listarChamadas = () => {
    return buscar.mock.calls.map(([url, opcoes]) => ({
        rota: `${opcoes!.method} ${new URL(String(url)).pathname}`,
        chave: (opcoes!.headers as Record<string, string>).access_token,
        corpo: opcoes!.body ? JSON.parse(opcoes!.body as string) : null,
    }));
};

beforeEach(() => {
    buscar.mockReset();
    vi.stubGlobal("fetch", buscar);
});

afterEach(() => vi.unstubAllGlobals());

describe("Asaas, contas das empresas", () => {
    it("abre a conta com a chave principal e registra o endereço dos avisos", async () => {
        responder({ id: "acc_1", walletId: "wal_1", accessToken: { apiKey: "da-empresa" } });

        const webhook = { url: "https://api.test/aviso", token: "t".repeat(64), email: "ana@teste.com" };

        expect(await criar().criarConta({ ...CONTA, webhook })).toEqual({
            conta_id: "acc_1",
            carteira_id: "wal_1",
            chave: "da-empresa",
        });

        const [chamada] = listarChamadas();

        expect(chamada).toMatchObject({
            rota: "POST /v3/accounts",
            chave: "principal",
            corpo: { cpfCnpj: "52998224725", incomeValue: 5000.5, birthDate: "1990-05-10" },
        });
        expect(chamada!.corpo.webhooks[0]).toMatchObject({ url: webhook.url, authToken: webhook.token });
        expect(buscar).toHaveBeenCalledTimes(1);
    });

    it("no ambiente de testes aprova a conta com a chave dela, e segue se não der", async () => {
        responder({ id: "acc_1", walletId: "wal_1", apiKey: "da-empresa" });
        responder({ errors: [{ code: "invalid" }] }, 400);

        await criar("https://api-sandbox.asaas.test").criarConta({ ...CONTA, webhook: null });

        expect(listarChamadas()[1]).toMatchObject({
            rota: "POST /v3/sandbox/myAccount/approve",
            chave: "da-empresa",
        });
    });

    it("explica os dados recusados sem repetir o texto do Asaas", async () => {
        responder({ errors: [{ code: "invalid_cpf", description: "O CPF 52998224725 já está em uso" }] }, 400);

        const erro = await criar()
            .criarConta({ ...CONTA, webhook: null })
            .catch((recusa: unknown) => recusa);

        expect(erro).toBeInstanceOf(ErroRecebimento);
        expect((erro as Error).message).not.toContain("52998224725");
    });

    it("trata o bloqueio da conta principal como recusa", async () => {
        responder({ code: "baas_trial_limit_child_account_creation_reached" }, 403);

        await expect(criar().criarConta({ ...CONTA, webhook: null })).rejects.toBeInstanceOf(ErroRecebimento);
    });

    it("lista os documentos que faltam enquanto a conta não é aprovada", async () => {
        responder({ general: "AWAITING_APPROVAL" });
        responder({
            data: [
                { title: "Selfie", description: "Foto", status: "NOT_SENT", onboardingUrl: "https://asaas.test/doc" },
                { title: "Contrato", description: null, status: "APPROVED" },
            ],
        });

        expect(await criar().consultarConta("da-empresa")).toEqual({
            status: "em_analise",
            pendencias: [
                { titulo: "Selfie", descricao: "Foto", status: "pendente", url_envio: "https://asaas.test/doc" },
            ],
        });
    });

    it("separa a parte fixa e a parte percentual de cada tarifa", async () => {
        responder({
            creditCard: { netValue: 969.61, feePercentage: 2.99, operationFee: 0.49 },
            pix: { netValue: 998.01, feePercentage: null, feeValue: 1.99 },
        });
        responder({ creditCard: { netValue: 964.61, feePercentage: 3.49, operationFee: 0.49 } });

        expect(await criar().consultarTarifas("da-empresa", ["pix", "cartao"], 2)).toEqual([
            { metodo: "pix", parcelas: 1, percentual: 0, fixo_centavos: 199 },
            { metodo: "cartao", parcelas: 1, percentual: 2.99, fixo_centavos: 49 },
            { metodo: "cartao", parcelas: 2, percentual: 3.49, fixo_centavos: 49 },
        ]);
    });

    it("cobra com a chave da empresa e só divide quando há comissão", async () => {
        const dados = {
            cliente_id: "cus_1",
            referencia: "cobranca-1",
            descricao: "Orçamento",
            metodo: "cartao",
            parcelas: 3,
            total_centavos: 10_050,
            vencimento: "2027-01-10",
        } as const;
        const provedor = criar();

        responder(COBRANCA);
        await provedor.criarCobranca("da-empresa", { ...dados, comissao_percentual: 0 });
        responder({ data: [{ id: "wal_principal" }] });
        responder({ ...COBRANCA, installment: "ins_1" });

        const cobranca = await provedor.criarCobranca("da-empresa", { ...dados, comissao_percentual: 1.5 });
        const [semComissao, carteira, comComissao] = listarChamadas();

        expect(semComissao).toMatchObject({
            chave: "da-empresa",
            corpo: { installmentCount: 3, totalValue: 100.5, billingType: "CREDIT_CARD" },
        });
        expect(semComissao!.corpo).not.toHaveProperty("split");
        expect(carteira).toMatchObject({ rota: "GET /v3/wallets/", chave: "principal" });
        expect(comComissao!.corpo.split).toEqual([{ walletId: "wal_principal", percentualValue: 1.5 }]);
        expect(cobranca).toMatchObject({ id: "pay_1", parcelamento_id: "ins_1", referencia: "cobranca-1" });
    });

    it("cancela o parcelamento inteiro e transfere por Pix", async () => {
        responder({ deleted: true });
        await criar().cancelarCobranca("da-empresa", { cobranca_id: "pay_1", parcelamento_id: "ins_1" });
        responder({ id: "tra_1", status: "BANK_PROCESSING" });

        const transferencia = await criar().transferir("da-empresa", {
            referencia: "transferencia-1",
            valor_centavos: 12_345,
            tipo_chave: "telefone",
            chave_pix: "42999995678",
        });
        const [cancelamento, saida] = listarChamadas();

        expect(cancelamento!.rota).toBe("DELETE /v3/installments/ins_1");
        expect(saida!.corpo).toMatchObject({ value: 123.45, pixAddressKeyType: "PHONE", operationType: "PIX" });
        expect(transferencia).toEqual({ id: "tra_1", status: "pendente" });
    });

    it("tenta de novo o cancelamento que falhou no provedor", async () => {
        responder({ errors: [{ code: "unknow.error" }] }, 500);
        responder({ deleted: true });

        await criar().cancelarCobranca("da-empresa", { cobranca_id: "pay_1", parcelamento_id: null });

        expect(listarChamadas().map(({ rota }) => rota)).toEqual(Array(2).fill("DELETE /v3/payments/pay_1"));
    });

    it("trata a falta de permissão para transferir como recusa", async () => {
        responder({ errors: [{ code: "insufficient_permission" }] }, 403);

        const dados = {
            referencia: "transferencia-1",
            valor_centavos: 100,
            tipo_chave: "email",
            chave_pix: "ana@teste.com",
        } as const;

        await expect(criar().transferir("da-empresa", dados)).rejects.toBeInstanceOf(ErroRecebimento);
    });

    it("confere o token e lê do que o aviso fala", () => {
        const { conferir, interpretar } = criar().webhook;

        expect(conferir({ "asaas-access-token": "certo" }, "certo")).toBe(true);
        expect(conferir({ "asaas-access-token": "errado" }, "certo")).toBe(false);
        expect(conferir({}, "certo")).toBe(false);
        expect(interpretar({ id: "evt_1", event: "PAYMENT_RECEIVED", payment: COBRANCA })).toEqual({
            evento_id: "evt_1",
            assunto: "cobranca",
            cobranca_id: "pay_1",
            referencia: "cobranca-1",
        });
        expect(interpretar({ id: "evt_2", event: "TRANSFER_DONE", transfer: { id: "tra_1" } })).toMatchObject({
            assunto: "transferencia",
            transferencia_id: "tra_1",
        });
        expect(interpretar({ id: "evt_3", event: "ACCOUNT_STATUS_GENERAL_APPROVAL_APPROVED" })).toMatchObject({
            assunto: "conta",
        });
        expect(interpretar({ id: "evt_4", event: "INVOICE_CREATED" })).toBeNull();
        expect(interpretar("texto")).toBeNull();
    });
});
