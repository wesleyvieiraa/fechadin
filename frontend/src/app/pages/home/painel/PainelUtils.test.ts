import type { Painel } from "@fechadin/shared";
import { expect, it } from "vitest";

import { descreverFechado } from "./PainelUtils";

const JANEIRO = new Date(2027, 0, 10);

const montarPainel = (fechadoCentavos: number, anteriorCentavos: number): Painel => ({
    total_enviados: 0,
    total_enviados_aprovados: 0,
    taxa_fechamento: null,
    fechado_centavos: fechadoCentavos,
    fechado_mes_anterior_centavos: anteriorCentavos,
    tem_link_aprovacao: true,
});

const descrever = (fechadoCentavos: number, anteriorCentavos: number) => {
    const { texto, subiu } = descreverFechado(montarPainel(fechadoCentavos, anteriorCentavos), JANEIRO);

    return { texto: texto.replaceAll(" ", " "), subiu };
};

it("compara o mês com o anterior, inclusive na virada do ano", () => {
    expect(descrever(30_000, 10_000)).toEqual({ texto: "R$ 200,00 a mais que dezembro", subiu: true });
    expect(descrever(5_000, 10_000)).toEqual({ texto: "Em dezembro foram R$ 100,00", subiu: false });
    expect(descrever(5_000, 0)).toEqual({ texto: "Nada fechado em dezembro", subiu: false });
});
