import { describe, expect, it } from "vitest";

import * as CorrecaoTextoUtil from "./correcao-texto.util";

describe("preservaConteudo", () => {
    it.each([
        ["metade na entrada e o resto no fim", "Metade na entrada e o resto no fim."],
        ["nao incluso material,garantia de 90 dias", "Não incluso material, garantia de 90 dias."],
        ["a vista no pics", "À vista no Pix"],
    ])("aceita a correção de escrita de %j", (original, corrigido) => {
        expect(CorrecaoTextoUtil.preservaConteudo(original, corrigido)).toBe(true);
    });

    it.each([
        ["50% de sinal", "60% de sinal"],
        ["12x sem juros", "12x sem juros no cartão de crédito"],
        ["material por conta do cliente", "Os materiais serão fornecidos pelo contratante."],
        ["linha um\nlinha dois", "Linha um, linha dois"],
    ])("recusa a mudança de conteúdo de %j", (original, corrigido) => {
        expect(CorrecaoTextoUtil.preservaConteudo(original, corrigido)).toBe(false);
    });
});

describe("ocultarDados", () => {
    it("esconde chave Pix, e-mail e telefone e põe de volta na ordem", () => {
        const texto =
            "pix 123.456.789-09, joao@empresa.test, (42) 99999-1234 ou 1b2c3d4e-1111-2222-3333-444455556666 em 30 dias";
        const { oculto, restaurar } = CorrecaoTextoUtil.ocultarDados(texto);

        expect(oculto).toBe("pix [DADO1], [DADO2], [DADO3] ou [DADO4] em 30 dias");
        expect(restaurar(oculto)).toBe(texto);
    });

    it("recusa a volta quando uma marca some ou aparece outra", () => {
        const { restaurar } = CorrecaoTextoUtil.ocultarDados("pix 12345678909");

        expect(restaurar("Pix")).toBeNull();
        expect(restaurar("Pix [DADO1] [DADO2]")).toBeNull();
    });
});
