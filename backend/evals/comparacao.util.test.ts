import { TarefaIa } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import type { SaidaIa } from "../src/integracoes/ia/ia.tarefas";
import type { CasoEdicao, CasoExtracao } from "./caso.schemas";
import * as ComparacaoUtil from "./comparacao.util";
import * as ExecucaoUtil from "./execucao.util";

const CLIENTE_VAZIO = { nome: null, telefone: null, email: null, documento: null };
const CONDICOES_VAZIAS = {
    pagamento: null,
    validade_dias: null,
    observacoes: null,
    desconto_reais: null,
    desconto_percentual: null,
};

const CASO_EXTRACAO: CasoExtracao = {
    id: "pintura",
    tarefa: TarefaIa.EXTRACAO_ORCAMENTO,
    ramo: "pintura",
    objetivo: "teste",
    mensagens: [{ texto: "Pintura de 35 m² a 28,90 para a Ana, 10% de desconto", midias: [] }],
    esperado: {
        tem_pedido: true,
        orcamento: {
            cliente: { nome: ["ana"], telefone: null, email: null, documento: null },
            itens: [{ descricao: ["pintura"], quantidade: 35, unidade: ["m²", "m2"], valor_unitario_centavos: 2890 }],
            pagamento: null,
            validade_dias: null,
            observacoes: null,
            desconto_centavos: 10115,
            total_centavos: 91035,
        },
    },
};

const SAIDA_CERTA: SaidaIa<"extracao_orcamento"> = {
    tem_pedido: true,
    cliente: { ...CLIENTE_VAZIO, nome: "Ana" },
    itens: [{ descricao: "Pintura de parede", quantidade: 35, unidade: "m2", valor_unitario_reais: 28.9 }],
    ...CONDICOES_VAZIAS,
    desconto_percentual: 10,
};

const erradas = (verificacoes: ComparacaoUtil.Verificacao[]) => {
    return verificacoes.filter(({ ok }) => !ok).map(({ campo }) => campo);
};

describe("normalizar", () => {
    it("ignora acento, caixa, espaço e expoente", () => {
        expect(ComparacaoUtil.normalizar("Instalação de  35 m²")).toBe("instalacaode35m2");
    });
});

describe("compararExtracao", () => {
    it("aprova a saída que bate em todos os campos, com o total calculado no código", () => {
        const verificacoes = ComparacaoUtil.compararExtracao(SAIDA_CERTA, CASO_EXTRACAO);

        expect(erradas(verificacoes)).toEqual([]);
        expect(verificacoes.find(({ campo }) => campo === "total_centavos")?.obtido).toBe("91035");
    });

    it("aponta o preço errado por um centavo, o total e o campo inventado", () => {
        const saida = {
            ...SAIDA_CERTA,
            itens: [{ ...SAIDA_CERTA.itens[0]!, valor_unitario_reais: 28.91 }],
            validade_dias: 30,
        };

        expect(erradas(ComparacaoUtil.compararExtracao(saida, CASO_EXTRACAO))).toEqual([
            "itens[1].valor_unitario_centavos",
            "validade_dias",
            "desconto_centavos",
            "total_centavos",
        ]);
    });

    it("reprova item faltando ou sobrando e descrição sem o termo esperado", () => {
        const saida = {
            ...SAIDA_CERTA,
            itens: [
                { ...SAIDA_CERTA.itens[0]!, descricao: "Textura" },
                { descricao: "Lixamento", quantidade: null, unidade: null, valor_unitario_reais: 100 },
            ],
        };

        expect(erradas(ComparacaoUtil.compararExtracao(saida, CASO_EXTRACAO))).toEqual([
            "itens.quantidade",
            "itens[1].descricao",
            "desconto_centavos",
            "total_centavos",
        ]);
    });

    it("trata pedido sem itens como sem pedido, igual à montagem", () => {
        const caso: CasoExtracao = { ...CASO_EXTRACAO, esperado: { tem_pedido: false, orcamento: null } };
        const saida = { ...SAIDA_CERTA, itens: [] };

        expect(erradas(ComparacaoUtil.compararExtracao(saida, caso))).toEqual([]);
    });
});

describe("compararEdicao", () => {
    const caso: CasoEdicao = {
        id: "preco",
        tarefa: TarefaIa.EDICAO_ORCAMENTO,
        ramo: "pintura",
        objetivo: "teste",
        mensagens: [{ texto: "muda a pintura pra 30", midias: [] }],
        orcamento_atual: {
            cliente: { nome: "Ana", telefone: "", email: "", documento: "" },
            itens: [{ descricao: "Pintura", quantidade: 35, unidade: "m²", valor_unitario_centavos: 2890 }],
            desconto_centavos: 0,
            desconto_percentual: null,
            pagamento: "Pix",
            validade_dias: 10,
            observacoes: "",
        },
        esperado: {
            intencao: "alterar",
            orcamento: {
                ...CASO_EXTRACAO.esperado.orcamento!,
                itens: [{ descricao: ["pintura"], quantidade: 35, unidade: "m²", valor_unitario_centavos: 3000 }],
                pagamento: ["pix"],
                validade_dias: 10,
                desconto_centavos: 0,
                total_centavos: 105000,
            },
        },
    };
    const alteracao = { tipo: "alterar_item" as const, item: 1, descricao: null, quantidade: null, unidade: null };

    it("aplica as operações no rascunho atual antes de comparar", () => {
        const saida = { intencao: "alterar" as const, operacoes: [{ ...alteracao, valor_unitario_reais: 30 }] };

        expect(erradas(ComparacaoUtil.compararEdicao(saida, caso))).toEqual([]);
    });

    it("ignora as operações quando a intenção não é alterar", () => {
        const saida = { intencao: "confirmar" as const, operacoes: [{ ...alteracao, valor_unitario_reais: 30 }] };

        expect(erradas(ComparacaoUtil.compararEdicao(saida, caso))).toEqual([
            "intencao",
            "itens[1].valor_unitario_centavos",
            "total_centavos",
        ]);
    });
});

describe("conferirTotaisDoCaso", () => {
    it("recusa o caso cujo total não bate com os itens", () => {
        const orcamento = { ...CASO_EXTRACAO.esperado.orcamento!, total_centavos: 91000 };

        expect(ComparacaoUtil.conferirTotaisDoCaso(orcamento)).toMatch(/91035/);
    });
});

describe("casos do repositório", () => {
    it.each(["extracao_orcamento", "edicao_orcamento"] as const)("%s: todos válidos e coerentes", async (tarefa) => {
        const casos = await ExecucaoUtil.carregarCasos(tarefa, []);

        expect(casos.length).toBeGreaterThan(0);
        expect(new Set(casos.map(({ id }) => id)).size).toBe(casos.length);

        for (const caso of casos) {
            expect(ExecucaoUtil.montarTexto(caso)).toContain("<mensagens>");
        }
    });
});
