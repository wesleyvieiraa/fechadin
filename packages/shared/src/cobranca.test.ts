import { describe, expect, it } from "vitest";

import { calcularEtapas, CONDICOES_COBRANCA_INICIAIS, descreverCobranca } from "./cobranca";
import {
    type CondicoesCobranca,
    esquemaAtivarRecebimento,
    esquemaCondicoesCobranca,
    esquemaTransferencia,
} from "./esquemas/cobranca";

const normalizar = (texto: string) => texto.replaceAll("\u00a0", " ");

const RESTANTE = { descricao: "Entrega", tipo: "restante", valor: null } as const;

const montar = (mudancas: Partial<CondicoesCobranca> = {}): CondicoesCobranca => ({
    etapas: [{ descricao: "Sinal", tipo: "percentual", valor: 50 }, RESTANTE],
    metodos: ["pix", "cartao"],
    parcelas: 1,
    taxa_por: "empresa",
    ...mudancas,
});

describe("calcularEtapas", () => {
    it("fecha sempre com o total, com a sobra na última", () => {
        const terco = { descricao: "Parte", tipo: "percentual", valor: 33.33 } as const;

        expect(calcularEtapas(10_001, montar().etapas)).toEqual([5_001, 5_000]);
        expect(calcularEtapas(10_000, [terco, terco, RESTANTE])).toEqual([3_333, 3_333, 3_334]);
        expect(calcularEtapas(10_000, [RESTANTE])).toEqual([10_000]);
    });

    it("deixa a última negativa quando os valores fixos passam do total", () => {
        expect(calcularEtapas(1_000, [{ descricao: "Sinal", tipo: "valor", valor: 5_000 }, RESTANTE])).toEqual([
            5_000, -4_000,
        ]);
    });
});

describe("descreverCobranca", () => {
    it("escreve as etapas e as formas", () => {
        expect(descreverCobranca(montar())).toBe("Sinal: 50%\nEntrega: 50%\nPix ou cartão");
        expect(descreverCobranca(CONDICOES_COBRANCA_INICIAIS)).toBe("Pix, boleto ou cartão");
    });

    it("diz as parcelas, quem fica com a taxa e o valor fixo", () => {
        const comValor = montar({
            etapas: [{ descricao: "Sinal", tipo: "valor", valor: 20_000 }, RESTANTE],
            parcelas: 12,
        });

        expect(normalizar(descreverCobranca(comValor))).toBe(
            "Sinal: R$ 200,00\nEntrega: restante\nPix ou cartão em até 12x sem juros",
        );
        expect(descreverCobranca({ ...comValor, etapas: [RESTANTE], taxa_por: "cliente" })).toBe(
            "Pix ou cartão em até 12x, com a taxa do meio de pagamento",
        );
    });
});

it("recusa etapas que não fecham e formas repetidas", () => {
    const validar = (dados: Partial<CondicoesCobranca>) => {
        return esquemaCondicoesCobranca.safeParse(montar(dados)).error?.issues.map(({ path }) => path.join(".")) ?? [];
    };
    const sinal = (valor: number | null) => ({ descricao: "Sinal", tipo: "percentual", valor }) as const;

    expect(validar({})).toEqual([]);
    expect(validar({ etapas: [sinal(100), RESTANTE] })).toEqual(["etapas.0.valor"]);
    expect(validar({ etapas: [sinal(null), RESTANTE] })).toEqual(["etapas.0.valor"]);
    expect(validar({ etapas: [sinal(50)] })).toEqual(["etapas.0.tipo"]);
    expect(validar({ etapas: [RESTANTE, RESTANTE] })).toEqual(["etapas.0.tipo"]);
    expect(validar({ metodos: ["pix", "pix"] })).toEqual(["metodos"]);
    expect(validar({ metodos: [] })).toEqual(["metodos"]);
    expect(validar({ parcelas: 13 })).toEqual(["parcelas"]);
});

it("limpa a chave Pix conforme o tipo e recusa a que não confere", () => {
    const ler = (tipoChave: string, chavePix: string) => {
        return esquemaTransferencia.safeParse({
            pedido_id: "019b2d1e-7f00-7000-8000-000000000001",
            valor_centavos: 100,
            tipo_chave: tipoChave,
            chave_pix: chavePix,
            senha: "teste",
        }).data?.chave_pix;
    };

    expect(ler("cpf", "529.982.247-25")).toBe("52998224725");
    expect(ler("telefone", "(42) 99999-5678")).toBe("42999995678");
    expect(ler("email", " Ana@Teste.com ")).toBe("ana@teste.com");
    expect(ler("cnpj", "529.982.247-25")).toBeUndefined();
    expect(ler("aleatoria", "abc")).toBeUndefined();
});

it("pede a data de nascimento no CPF e o tipo da empresa no CNPJ", () => {
    const validar = (dados: object) => {
        const resultado = esquemaAtivarRecebimento.safeParse({
            nome: "Ana Paula",
            documento: "529.982.247-25",
            data_nascimento: "1990-05-10",
            tipo_empresa: null,
            email: "ana@teste.com",
            celular: "42999995678",
            renda_mensal_centavos: 500_000,
            cep: "84010000",
            logradouro: "Rua A",
            numero: "10",
            complemento: "",
            bairro: "Centro",
            cidade: "Ponta Grossa",
            uf: "PR",
            aceite: true,
            ...dados,
        });

        return resultado.error?.issues.map(({ path }) => path[0]) ?? [];
    };

    expect(validar({})).toEqual([]);
    expect(validar({ data_nascimento: "" })).toEqual(["data_nascimento"]);
    expect(validar({ data_nascimento: "2020-01-01" })).toEqual(["data_nascimento"]);
    expect(validar({ documento: "11.222.333/0001-81" })).toEqual(["tipo_empresa"]);
    expect(validar({ aceite: false })).toEqual(["aceite"]);
});
