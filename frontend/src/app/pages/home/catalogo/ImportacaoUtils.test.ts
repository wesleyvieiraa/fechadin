import type { ItemLido } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import * as ImportacaoUtils from "./ImportacaoUtils";

const criarLido = (dados: Partial<ItemLido>): ItemLido => ({
    nome: "Pintura",
    descricao: "",
    unidade: "m²",
    precos_centavos: [1000, 2500],
    existente: null,
    repetido: false,
    ...dados,
});

const montar = (...itens: Partial<ItemLido>[]) => {
    return ImportacaoUtils.montarItens({ colunas_preco: ["Custo", "Venda"], itens: itens.map(criarLido) }, 1);
};

describe("montarItens", () => {
    it.each([
        ["novo", {}, "novo", true],
        ["preço diferente", { existente: { nome: "Pintura", preco_centavos: 2000 } }, "atualizar", true],
        ["preço igual", { existente: { nome: "Pintura", preco_centavos: 2500 } }, "igual", false],
        ["sem preço na coluna", { precos_centavos: [1000, null] }, "sem_preco", false],
        ["repetido", { repetido: true }, "novo", false],
    ])("%s", (_, dados, situacao, marcado) => {
        const [item] = montar(dados);

        expect(ImportacaoUtils.obterSituacao(item!)).toBe(situacao);
        expect(item!.marcado).toBe(marcado);
    });
});

it("mudar o nome desfaz a ligação com o catálogo; mudar só o preço, não", () => {
    const [item] = montar({ existente: { nome: "Pintura", preco_centavos: 2000 } });
    const dados = { nome: "Pintura", descricao: "", unidade: "m²", preco_centavos: 3000 };

    expect(ImportacaoUtils.editarItem(item!, dados).existente).not.toBeNull();
    expect(ImportacaoUtils.editarItem(item!, { ...dados, nome: "Pintura externa" }).existente).toBeNull();
});

it("depois de guardar, ficam os que não foram marcados e os conflitos com o preço de agora", () => {
    const itens = montar({ nome: "A" }, { nome: "B", repetido: true }, { nome: "C" });
    const escolhidos = ImportacaoUtils.listarEscolhidos(itens);
    const conflitos = [{ posicao: 1, existente: { nome: "C", preco_centavos: 900 } }];
    const restantes = ImportacaoUtils.aplicarResultado(itens, escolhidos, {
        criados: 1,
        atualizados: 0,
        iguais: 0,
        conflitos,
    });

    expect(restantes.map(({ nome, marcado }) => [nome, marcado])).toEqual([
        ["B", false],
        ["C", false],
    ]);
    expect(ImportacaoUtils.montarDados(restantes).itens[1]).toMatchObject({ preco_atual_centavos: 900 });
});

it("o conflito atualiza o preço de antes nas outras linhas do mesmo item", () => {
    const existente = { nome: "A", preco_centavos: 2000 };
    const itens = montar({ nome: "A", existente }, { nome: "A", existente, repetido: true });
    const conflitos = [{ posicao: 0, existente: { ...existente, preco_centavos: 2200 } }];
    const resultado = { criados: 0, atualizados: 0, iguais: 0, conflitos };
    const restantes = ImportacaoUtils.aplicarResultado(itens, ImportacaoUtils.listarEscolhidos(itens), resultado);

    expect(restantes.map((item) => item.existente?.preco_centavos)).toEqual([2200, 2200]);
});

it.each([
    [12, 3, "12 itens novos e 3 com preço atualizado"],
    [1, 0, "1 item novo"],
    [0, 1, "1 item com preço atualizado"],
    [0, 0, "Nada mudou no catálogo"],
])("%i criados e %i atualizados", (criados, atualizados, esperado) => {
    expect(ImportacaoUtils.descreverResultado({ criados, atualizados })).toBe(esperado);
});
