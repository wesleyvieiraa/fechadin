import { expect, it } from "vitest";

import { StatusOrcamento } from "./enums/status-orcamento";
import { esquemaItemOrcamento } from "./esquemas/orcamento";
import {
    calcularDiasValidade,
    calcularTotalItem,
    estaEditavel,
    estaVencido,
    extrairNumeroOrcamento,
    formatarNumeroOrcamento,
    formatarQuantidade,
} from "./orcamento";

it("formata o número e a quantidade do orçamento", () => {
    expect([1, 123, 12345].map(formatarNumeroOrcamento)).toEqual(["Nº 0001", "Nº 0123", "Nº 12345"]);
    expect(formatarQuantidade(1234.5, "m²")).toBe("1.234,5 m²");
    expect(formatarQuantidade(2, "")).toBe("2");
});

it("aceita quantidade com até 3 casas", () => {
    const validar = (quantidade: number) =>
        esquemaItemOrcamento.safeParse({ descricao: "Piso", quantidade, unidade: "m²", valor_unitario_centavos: 100 })
            .success;

    expect([0.1, 1.005, 3.5].map(validar)).toEqual([true, true, true]);
    expect([0, -1, 1.0005].map(validar)).toEqual([false, false, false]);
});

it("arredonda meio centavo para cima, sem erro de ponto flutuante", () => {
    const calcular = (quantidade: number, valorCentavos: number) =>
        calcularTotalItem({ quantidade, valor_unitario_centavos: valorCentavos });

    expect(calcular(1.005, 100)).toBe(101);
    expect(calcular(0.1, 3)).toBe(0);
    expect(calcular(2.5, 3333)).toBe(8333);
    expect(calcular(1_000_000, 10_000_000_000)).toBe(1e16);
});

it("desconta do item e recusa desconto maior que o valor dele", () => {
    const item = { descricao: "Botox", quantidade: 2, unidade: "", valor_unitario_centavos: 85_000 };
    const validar = (descontoCentavos?: number | null) =>
        esquemaItemOrcamento.safeParse({ ...item, desconto_centavos: descontoCentavos }).success;

    expect(calcularTotalItem({ ...item, desconto_centavos: 10_000 })).toBe(160_000);
    expect(calcularTotalItem({ ...item, desconto_centavos: 999_999 })).toBe(0);
    expect([undefined, null, 0, 170_000].map(validar)).toEqual([true, true, true, true]);
    expect([-1, 1.5, 170_001].map(validar)).toEqual([false, false, false]);
});

it("reconhece o número do orçamento na busca", () => {
    expect(["Nº 0123", "#123", "123", " n 7 "].map(extrairNumeroOrcamento)).toEqual([123, 123, 123, 7]);
    expect(["", "Ana", "12x", "1234567890"].map(extrairNumeroOrcamento)).toEqual([null, null, null, null]);
});

it("só vence o que ainda não foi aprovado", () => {
    const agora = new Date("2026-12-16T12:00:00Z");
    const ontem = "2026-12-15T12:00:00Z";

    expect(estaVencido(StatusOrcamento.VISUALIZADO, ontem, agora)).toBe(true);
    expect(estaVencido(StatusOrcamento.VISUALIZADO, "2026-12-17T12:00:00Z", agora)).toBe(false);
    expect(estaVencido(StatusOrcamento.APROVADO, ontem, agora)).toBe(false);
});

it("só deixa editar o que está em aberto e dentro da validade", () => {
    const agora = new Date("2026-12-16T12:00:00Z");
    const amanha = "2026-12-17T12:00:00Z";
    const ontem = "2026-12-15T12:00:00Z";

    expect(estaEditavel(StatusOrcamento.ALTERACAO_SOLICITADA, amanha, agora)).toBe(true);
    expect(estaEditavel(StatusOrcamento.ENVIADO, ontem, agora)).toBe(false);
    expect(estaEditavel(StatusOrcamento.APROVADO, amanha, agora)).toBe(false);
});

it("conta os dias de validade pelo calendário de Brasília", () => {
    expect(calcularDiasValidade("2026-12-16T02:30:00.000Z", "2026-12-31T02:59:59.999Z")).toBe(15);
    expect(calcularDiasValidade("2026-12-16T12:00:00.000Z", "2026-12-18T02:59:59.999Z")).toBe(1);
});
