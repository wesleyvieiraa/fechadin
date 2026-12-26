import type { RascunhoConversa } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import * as ConversaTextoUtil from "./conversa-texto.util";
import * as RascunhoConversaUtil from "./rascunho-conversa.util";

const criarAberto = (nome: string, titulo: string): RascunhoConversa => ({
    titulo,
    orcamento_id: null,
    rascunho: {
        cliente: { nome, telefone: "", email: "", documento: "" },
        itens: [
            {
                descricao: "Limpeza de sofá",
                quantidade: 1,
                unidade: "",
                valor_unitario_centavos: 15_000,
                desconto_centavos: 0,
                imagem_chave: null,
            },
        ],
        desconto_centavos: 0,
        desconto_percentual: null,
        pagamento: "Pix",
        validade_dias: 30,
        observacoes: "",
    },
});

describe("montarResumo", () => {
    it("mostra um bloco para cada orçamento e pede uma confirmação só", () => {
        const resumo = ConversaTextoUtil.montarResumo(
            [criarAberto("Ana", "Básico"), criarAberto("Ana", "Completo")],
            [],
        );

        expect(resumo).toContain("*2 orçamentos para Ana*");
        expect(resumo).toContain("*1. Básico: ");
        expect(resumo).toContain("*2. Completo: ");
        expect(resumo).toContain("Cada um sai no seu PDF");
        expect(resumo).toContain("Responda *1* para gerar os 2");
    });

    it("não repete o nome do cliente quando o título é igual a ele", () => {
        const resumo = ConversaTextoUtil.montarResumo([criarAberto("Ana", "ana"), criarAberto("Bruno", "Sofá")], []);

        expect(resumo).toContain("*1. Ana: ");
        expect(resumo).toContain("*2. Bruno, Sofá: ");
    });
});

it("mostra o valor da parcela no resumo", () => {
    const aberto = criarAberto("Ana", "");
    const rascunho = { ...aberto.rascunho, parcelas: 3, acrescimo_percentual: 10 };
    const resumo = ConversaTextoUtil.montarResumo([{ ...aberto, rascunho }], []).replaceAll("\u00a0", " ");

    expect(resumo).toContain("Parcelado: 3x de R$ 55,00 (total a prazo: R$ 165,00)");
});

describe("limitar", () => {
    it("fica com os cinco primeiros e avisa", () => {
        const seis = Array.from({ length: 6 }, (_, i) => criarAberto(`Cliente ${i + 1}`, ""));
        const { rascunhos, avisos } = RascunhoConversaUtil.limitar(seis, []);

        expect(rascunhos).toEqual(seis.slice(0, 5));
        expect(avisos).toEqual(["Monto até 5 orçamentos por vez. Deixei os últimos de fora."]);
    });
});
