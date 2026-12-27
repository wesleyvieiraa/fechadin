import { type Assinatura, type Fatura } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import * as AssinaturaUtils from "./AssinaturaUtils";

const AGORA = new Date("2026-12-16T15:00:00Z");
const FIM = "2026-12-24T02:59:59.999Z";

const criarAssinatura = (mudancas: Partial<Assinatura> = {}): Assinatura => ({
    status: "ativa",
    plano: {
        id: "essencial",
        nome: "Essencial",
        preco_centavos: 3990,
        orcamentos_por_dia: null,
        orcamentos_por_mes: 60,
        funcionalidades: [],
    },
    preco_personalizado: false,
    ciclo: "mensal",
    acesso_ate: FIM,
    bloqueio_em: null,
    renova: true,
    cancelada_em: null,
    cartao: null,
    cortesia: false,
    bloqueio_manual: false,
    mudanca: null,
    uso: { hoje: 1, mes: 8 },
    cota_extra: 0,
    faturas_pendentes: [],
    documento: null,
    endereco_cobranca: {
        cep: null,
        logradouro: null,
        numero: null,
        complemento: null,
        bairro: null,
        cidade: null,
        uf: null,
    },
    cupom: null,
    cupom_sugerido: null,
    ...mudancas,
});

const criarFatura = (mudancas: Partial<Fatura>): Fatura => ({
    id: "1",
    tipo: "assinatura",
    status: "pendente",
    descricao: "Plano Essencial mensal",
    valor_centavos: 3990,
    vencimento: "2026-12-16",
    pago_em: null,
    url_pagamento: "",
    ...mudancas,
});

describe("obterModo", () => {
    it.each([
        ["em dia troca", {}, "trocar"],
        ["cancelada reativa", { renova: false, cancelada_em: FIM }, "reativar"],
        ["em teste contrata", { status: "em_teste" }, "contratar"],
        ["no gratuito contrata", { acesso_ate: null, renova: false }, "contratar"],
        ["bloqueada contrata", { status: "bloqueada", acesso_ate: "2026-12-01T00:00:00Z" }, "contratar"],
    ] as const)("%s", (_caso, mudancas, modo) => {
        expect(AssinaturaUtils.obterModo(criarAssinatura(mudancas), AGORA)).toBe(modo);
    });
});

describe("descreverSituacao", () => {
    it("diz até quando vale e o que vem depois", () => {
        const mudanca = {
            plano_id: "profissional",
            plano_nome: "Profissional",
            ciclo: "mensal",
            preco_centavos: 7990,
            vale_em: null,
        } as const;

        expect(AssinaturaUtils.descreverSituacao(criarAssinatura(), AGORA)).toBe("Pago até 23/12/2026.");
        expect(
            AssinaturaUtils.descreverSituacao(criarAssinatura({ mudanca: { ...mudanca, vale_em: FIM } }), AGORA),
        ).toBe("Pago até 23/12/2026. Em 24/12/2026, muda para o Profissional mensal.");
        expect(
            AssinaturaUtils.descreverSituacao(criarAssinatura({ acesso_ate: null, renova: true, mudanca }), AGORA),
        ).toBe("O Profissional mensal começa assim que a fatura for paga.");
    });

    it("na cortesia, não fala em pagamento nem deixa cancelar", () => {
        const cortesia = criarAssinatura({ cortesia: true, renova: false });

        expect(AssinaturaUtils.descreverSituacao(cortesia, AGORA)).toBe(
            "Cortesia do FechaDin até 23/12/2026. Depois, vira o plano Grátis.",
        );
        expect(AssinaturaUtils.descreverSituacao({ ...cortesia, acesso_ate: null }, AGORA)).toBe(
            "Cortesia do FechaDin, sem cobrança.",
        );
        expect(AssinaturaUtils.podeCancelar(cortesia, AGORA)).toBe(false);
    });
});

describe("descreverEscolhaAtual", () => {
    const escolha = { plano_id: "essencial", ciclo: "mensal" } as const;

    it("marca o plano em uso, mas deixa escolher o do teste que ainda não foi assinado", () => {
        const emTeste = criarAssinatura({ status: "em_teste", renova: false });

        expect(AssinaturaUtils.descreverEscolhaAtual(criarAssinatura(), escolha, AGORA)).toBe("Seu plano");
        expect(
            AssinaturaUtils.descreverEscolhaAtual(criarAssinatura(), { ...escolha, ciclo: "anual" }, AGORA),
        ).toBeNull();
        expect(AssinaturaUtils.descreverEscolhaAtual(emTeste, escolha, AGORA)).toBeNull();
    });
});

describe("separarFaturas", () => {
    it("só pede pagamento da recorrente perto do vencimento", () => {
        const distante = criarFatura({ vencimento: "2027-12-16" });
        const proxima = criarFatura({ vencimento: "2026-12-20" });
        const pacote = criarFatura({ tipo: "pacote_extra", vencimento: "2027-12-16" });

        expect(AssinaturaUtils.separarFaturas([proxima, pacote, distante], AGORA, null)).toEqual({
            a_pagar: [proxima, pacote],
            proxima: distante,
        });
    });

    it("com cartão salvo, espera o dia do débito passar", () => {
        const cartao = { bandeira: "VISA", final: "2220" };
        const hoje = criarFatura({ vencimento: "2026-12-16" });
        const vencida = criarFatura({ vencimento: "2026-12-15" });

        expect(AssinaturaUtils.separarFaturas([hoje], AGORA, cartao)).toEqual({ a_pagar: [], proxima: hoje });
        expect(AssinaturaUtils.separarFaturas([vencida], AGORA, cartao)).toEqual({
            a_pagar: [vencida],
            proxima: null,
        });
    });
});

describe("descreverCartao", () => {
    it.each([
        ["VISA", "Visa final 2220"],
        ["UNKNOWN", "cartão final 2220"],
        ["", "cartão final 2220"],
    ])("%s", (bandeira, texto) => {
        expect(AssinaturaUtils.descreverCartao({ bandeira, final: "2220" })).toBe(texto);
    });
});

describe("descreverVencimento", () => {
    it.each([
        ["2026-12-16", "Vence hoje"],
        ["2026-12-20", "Vence em 20/12/2026"],
        ["2026-12-10", "Venceu em 10/12/2026"],
    ])("%s", (vencimento, texto) => {
        expect(AssinaturaUtils.descreverVencimento(vencimento, AGORA)).toBe(texto);
    });
});

describe("endereço de quem paga", () => {
    const endereco = {
        cep: "84010000",
        logradouro: "Rua das Flores",
        numero: "10",
        complemento: null,
        bairro: "Centro",
        cidade: "Ponta Grossa",
        uf: "PR",
    } as const;

    it("reaproveita só o endereço completo", () => {
        const completo = AssinaturaUtils.obterEnderecoCompleto(criarAssinatura({ endereco_cobranca: endereco }));

        expect(completo).toEqual({ ...endereco, complemento: "" });
        expect(
            AssinaturaUtils.obterEnderecoCompleto(
                criarAssinatura({ endereco_cobranca: { ...endereco, numero: null } }),
            ),
        ).toBeNull();
    });
});
