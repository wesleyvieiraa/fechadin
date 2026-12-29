import { CONDICOES_COBRANCA_INICIAIS, esquemaCondicoesCobranca } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import * as CobrancaUtils from "./CobrancaUtils";

const [UNICA, METADE, TRES] = CobrancaUtils.MODELOS_ETAPAS.map(({ valor }) => valor);

describe("MODELOS_ETAPAS", () => {
    it.each(CobrancaUtils.MODELOS_ETAPAS)("$rotulo passa no schema", ({ valor }) => {
        const condicoes = { ...CONDICOES_COBRANCA_INICIAIS, etapas: valor };

        expect(esquemaCondicoesCobranca.safeParse(condicoes).success).toBe(true);
    });
});

describe("incluirEtapa e removerEtapa", () => {
    it("inclui antes do restante e, ao tirar, volta ao pagamento único", () => {
        const etapas = CobrancaUtils.incluirEtapa(UNICA!);

        expect(etapas).toEqual([
            { descricao: "Sinal", tipo: "percentual", valor: null },
            { descricao: "Na entrega", tipo: "restante", valor: null },
        ]);
        expect(CobrancaUtils.removerEtapa(etapas, 0)).toEqual(UNICA);
    });

    it("mantém o nome que a pessoa deu à última etapa", () => {
        const [, ultima] = CobrancaUtils.incluirEtapa([{ ...UNICA![0]!, descricao: "No fim da obra" }]);

        expect(ultima!.descricao).toBe("No fim da obra");
        expect(CobrancaUtils.removerEtapa(TRES!, 1).map(({ descricao }) => descricao)).toEqual(["Sinal", "Na entrega"]);
    });
});

describe("alternarMetodo", () => {
    it("inclui na ordem das opções e tira a já marcada", () => {
        expect(CobrancaUtils.alternarMetodo(["cartao"], "pix")).toEqual(["pix", "cartao"]);
        expect(CobrancaUtils.alternarMetodo(["pix", "cartao"], "pix")).toEqual(["cartao"]);
    });
});

describe("calcularParciais", () => {
    it("divide o total e deixa vazio o que ainda não dá para calcular", () => {
        const vazia = CobrancaUtils.incluirEtapa(UNICA!);

        expect(CobrancaUtils.calcularParciais(100_001, { etapas: METADE! })).toEqual([50_001, 50_000]);
        expect(CobrancaUtils.calcularParciais(100_000, { etapas: vazia })).toEqual([null, null]);
        expect(CobrancaUtils.calcularParciais(0, { etapas: METADE! })).toEqual([null, null]);
    });

    it("não mostra o restante negativo", () => {
        const etapas = [{ descricao: "Sinal", tipo: "valor" as const, valor: 20_000 }, UNICA![0]!];

        expect(CobrancaUtils.calcularParciais(10_000, { etapas })).toEqual([20_000, null]);
    });
});
