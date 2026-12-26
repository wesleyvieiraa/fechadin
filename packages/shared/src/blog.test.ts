import { describe, expect, it } from "vitest";

import { calcularMinutosLeitura, filtrarLinks, gerarEndereco, listarLinks, separarTrechos } from "./blog";
import { esquemaConteudoPost } from "./esquemas/blog";

describe("links do post", () => {
    it("separa o texto dos links internos", () => {
        expect(separarTrechos("Use o [gerador grátis](/gerador-de-orcamento/) hoje.")).toEqual([
            { texto: "Use o ", caminho: null },
            { texto: "gerador grátis", caminho: "/gerador-de-orcamento/" },
            { texto: " hoje.", caminho: null },
        ]);
    });

    it("não transforma em link o que aponta para fora do site", () => {
        for (const destino of ["https://outro.com", "//outro.com/", "javascript:alert", "/sem-barra"]) {
            expect(separarTrechos(`[x](${destino})`)).toEqual([{ texto: "x", caminho: null }]);
        }
    });

    it("lista os destinos uma vez e tira só os recusados", () => {
        const texto = "[a](/precos/) e [b](/nao-existe/) e [c](/precos/)";

        expect(listarLinks([{ tipo: "lista", itens: [texto] }])).toEqual(["/precos/", "/nao-existe/"]);
        expect(filtrarLinks(texto, (caminho) => caminho === "/precos/")).toBe("[a](/precos/) e b e [c](/precos/)");
    });

    it("recusa no schema o post com link externo", () => {
        const conteudo = {
            titulo: "Um título válido",
            descricao: "Uma descrição com o tamanho mínimo pedido.",
            resumo: "Um resumo com o tamanho mínimo.",
            blocos: [{ tipo: "paragrafo", texto: "[x](https://outro.com)" }],
        };

        expect(esquemaConteudoPost.safeParse(conteudo).success).toBe(false);
    });
});

describe("endereço e leitura", () => {
    it("gera o endereço sem acento e sem cortar palavra", () => {
        expect(gerarEndereco("Orçamento de Pintura: quanto cobrar?")).toBe("orcamento-de-pintura-quanto-cobrar");
        expect(gerarEndereco("palavra ".repeat(20)).length).toBeLessThanOrEqual(80);
        expect(gerarEndereco("palavra ".repeat(20))).toMatch(/palavra$/);
    });

    it("conta pelo menos um minuto e arredonda para cima", () => {
        expect(calcularMinutosLeitura([{ tipo: "paragrafo", texto: "Oi" }])).toBe(1);
        expect(calcularMinutosLeitura([{ tipo: "paragrafo", texto: "palavra ".repeat(201) }])).toBe(2);
    });
});
