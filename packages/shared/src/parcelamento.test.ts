import { describe, expect, it } from "vitest";

import { esquemaCondicoesEmpresa } from "./esquemas/dados-empresa";
import { calcularParcelamento, formatarParcelamento, montarTextoPagamento } from "./parcelamento";

const normalizar = (texto: string) => texto.replaceAll("\u00a0", " ");

describe("calcularParcelamento", () => {
    it("divide o total sem juros e com acréscimo", () => {
        expect(calcularParcelamento(1_998_000, { parcelas: 12, acrescimo_percentual: 0 })).toMatchObject({
            valor_parcela_centavos: 166_500,
            total_centavos: 1_998_000,
        });
        expect(calcularParcelamento(34_000, { parcelas: 12, acrescimo_percentual: 10 })).toMatchObject({
            valor_parcela_centavos: 3_117,
            total_centavos: 37_400,
        });
        expect(calcularParcelamento(10_050, { parcelas: 2, acrescimo_percentual: 12.55 })?.total_centavos).toBe(11_311);
    });

    it("não calcula com a condição incompleta nem com a parcela abaixo de R$ 1,00", () => {
        expect(calcularParcelamento(34_000, { parcelas: 12, acrescimo_percentual: null })).toBeNull();
        expect(calcularParcelamento(34_000, { acrescimo_percentual: 10 })).toBeNull();
        expect(calcularParcelamento(0, { parcelas: 2, acrescimo_percentual: 0 })).toBeNull();
        expect(calcularParcelamento(1_100, { parcelas: 12, acrescimo_percentual: 0 })).toBeNull();
    });
});

it("escreve a parcela com ou sem o total a prazo", () => {
    const descrever = (acrescimo: number) =>
        normalizar(
            formatarParcelamento(calcularParcelamento(34_000, { parcelas: 12, acrescimo_percentual: acrescimo })!),
        );

    expect(descrever(10)).toBe("12x de R$ 31,17 (total a prazo: R$ 374,00)");
    expect(descrever(0)).toBe("12x de R$ 28,33 sem juros");
    expect(montarTextoPagamento({ pagamento: "Pix" })).toBe("Pix");
});

it("exige parcelas e acréscimo juntos", () => {
    const validar = (dados: object) => {
        const resultado = esquemaCondicoesEmpresa.safeParse({
            pagamento_padrao: "Pix",
            validade_padrao_dias: 15,
            observacoes_padrao: "",
            ...dados,
        });

        return resultado.error?.issues.map(({ path }) => path[0]) ?? [];
    };

    expect(validar({})).toEqual([]);
    expect(validar({ parcelas_padrao: 12, acrescimo_padrao_percentual: 0 })).toEqual([]);
    expect(validar({ parcelas_padrao: 12, acrescimo_padrao_percentual: null })).toEqual([
        "acrescimo_padrao_percentual",
    ]);
    expect(validar({ parcelas_padrao: null, acrescimo_padrao_percentual: 5 })).toEqual(["parcelas_padrao"]);
    expect(validar({ parcelas_padrao: 1, acrescimo_padrao_percentual: 0 })).toEqual(["parcelas_padrao"]);
});
