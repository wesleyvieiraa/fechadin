import { TarefaIa } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import type { SaidaIa } from "../src/integracoes/ia/ia.tarefas";
import {
    type CasoCorrespondencia,
    type CasoEdicao,
    type CasoExtracao,
    type CasoResposta,
    TAREFAS_AVALIADAS,
} from "./caso.schemas";
import * as ComparacaoUtil from "./comparacao.util";
import * as ExecucaoUtil from "./execucao.util";

const CLIENTE_VAZIO = { nome: null, telefone: null, email: null, documento: null };
const SEM_DESCONTO = { desconto_reais: null, desconto_percentual: null, valor_com_desconto_reais: null };
const CONDICOES_VAZIAS = {
    pagamento: null,
    parcelas: null,
    acrescimo_percentual: null,
    validade_dias: null,
    observacoes: null,
    desconto_reais: null,
    desconto_percentual: null,
};

const SEM_MODELO = { proposta: "nada" as const, mudancas: [] };

const CASO_EXTRACAO: CasoExtracao = {
    id: "pintura",
    tarefa: TarefaIa.EXTRACAO_ORCAMENTO,
    ramo: "pintura",
    objetivo: "teste",
    historico: [],
    proposta_modelo: null,
    oferta_refazer: null,
    modelo_atual: {},
    catalogo_atendido: false,
    recebe_pelo_link: false,
    mensagens: [{ texto: "Pintura de 35 m² a 28,90 para a Ana, 10% de desconto", midias: [] }],
    esperado: {
        tem_pedido: true,
        pergunta: false,
        modelo: SEM_MODELO,
        orcamentos: [
            {
                cliente: { nome: ["ana"], telefone: null, email: null, documento: null },
                itens: [
                    {
                        descricao: ["pintura"],
                        quantidade: 35,
                        unidade: ["m²", "m2"],
                        valor_unitario_centavos: 2890,
                        desconto_centavos: 0,
                    },
                ],
                pagamento: null,
                parcelas: null,
                acrescimo_percentual: null,
                validade_dias: null,
                observacoes: null,
                desconto_centavos: 10115,
                total_centavos: 91035,
            },
        ],
    },
};

type SaidaExtracao = SaidaIa<"extracao_orcamento">;

const ORCAMENTO_CERTO: SaidaExtracao["orcamentos"][number] = {
    titulo: null,
    cliente: { ...CLIENTE_VAZIO, nome: "Ana" },
    itens: [
        { descricao: "Pintura de parede", quantidade: 35, unidade: "m2", valor_unitario_reais: 28.9, ...SEM_DESCONTO },
    ],
    ...CONDICOES_VAZIAS,
    desconto_percentual: 10,
    cobranca: { etapas: [], metodos: [], parcelas_cartao: 0, taxa_cartao: "nao_dita" },
};

const montarSaida = (dados: Partial<typeof ORCAMENTO_CERTO> = {}): SaidaExtracao => ({
    tem_pedido: true,
    orcamentos: [{ ...ORCAMENTO_CERTO, ...dados }],
    modelo: SEM_MODELO,
    recado: null,
    pergunta: null,
});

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
        const verificacoes = ComparacaoUtil.compararExtracao(montarSaida(), CASO_EXTRACAO);

        expect(erradas(verificacoes)).toEqual([]);
        expect(verificacoes.find(({ campo }) => campo === "total_centavos")?.obtido).toBe("91035");
    });

    it("aponta o preço errado por um centavo, o total e o campo inventado", () => {
        const saida = montarSaida({
            itens: [{ ...ORCAMENTO_CERTO.itens[0]!, valor_unitario_reais: 28.91 }],
            validade_dias: 30,
        });

        expect(erradas(ComparacaoUtil.compararExtracao(saida, CASO_EXTRACAO))).toEqual([
            "itens[1].valor_unitario_centavos",
            "validade_dias",
            "desconto_centavos",
            "total_centavos",
        ]);
    });

    it("reprova item faltando ou sobrando e descrição sem o termo esperado", () => {
        const saida = montarSaida({
            itens: [
                { ...ORCAMENTO_CERTO.itens[0]!, descricao: "Textura" },
                { descricao: "Lixamento", quantidade: null, unidade: null, valor_unitario_reais: 100, ...SEM_DESCONTO },
            ],
        });

        expect(erradas(ComparacaoUtil.compararExtracao(saida, CASO_EXTRACAO))).toEqual([
            "itens.quantidade",
            "itens[1].descricao",
            "desconto_centavos",
            "total_centavos",
        ]);
    });

    it("aponta o orçamento e a pergunta que sobram", () => {
        const saida = { ...montarSaida(), pergunta: "Qual?", orcamentos: [ORCAMENTO_CERTO, ORCAMENTO_CERTO] };

        expect(erradas(ComparacaoUtil.compararExtracao(saida, CASO_EXTRACAO))).toEqual([
            "pergunta",
            "orcamentos.quantidade",
        ]);
    });

    it("trata pedido sem itens nem cliente como sem pedido, igual à montagem", () => {
        const caso: CasoExtracao = {
            ...CASO_EXTRACAO,
            esperado: { tem_pedido: false, orcamentos: [], pergunta: false, modelo: SEM_MODELO },
        };
        const saida = montarSaida({ itens: [], cliente: CLIENTE_VAZIO });

        expect(erradas(ComparacaoUtil.compararExtracao(saida, caso))).toEqual([]);
    });
});

describe("compararEdicao", () => {
    const caso: CasoEdicao = {
        id: "preco",
        tarefa: TarefaIa.EDICAO_ORCAMENTO,
        ramo: "pintura",
        objetivo: "teste",
        historico: [],
        proposta_modelo: null,
        oferta_refazer: null,
        modelo_atual: {},
        catalogo_atendido: false,
        recebe_pelo_link: false,
        mensagens: [{ texto: "muda a pintura pra 30", midias: [] }],
        orcamentos_atuais: [
            {
                titulo: "",
                ja_gerado: false,
                cliente: { nome: "Ana", telefone: "", email: "", documento: "" },
                itens: [
                    {
                        descricao: "Pintura",
                        quantidade: 35,
                        unidade: "m²",
                        valor_unitario_centavos: 2890,
                        desconto_centavos: 0,
                    },
                ],
                desconto_centavos: 0,
                desconto_percentual: null,
                pagamento: "Pix",
                parcelas: null,
                acrescimo_percentual: null,
                validade_dias: 10,
                observacoes: "",
            },
        ],
        esperado: {
            intencao: "alterar",
            confirmados: [],
            pergunta: false,
            modelo: SEM_MODELO,
            orcamentos: [
                {
                    ...CASO_EXTRACAO.esperado.orcamentos[0]!,
                    itens: [
                        {
                            descricao: ["pintura"],
                            quantidade: 35,
                            unidade: "m²",
                            valor_unitario_centavos: 3000,
                            desconto_centavos: 0,
                        },
                    ],
                    pagamento: ["pix"],
                    validade_dias: 10,
                    desconto_centavos: 0,
                    total_centavos: 105000,
                },
            ],
        },
    };
    const alteracao = {
        tipo: "alterar_item" as const,
        orcamento: 1,
        item: 1,
        descricao: null,
        quantidade: null,
        unidade: null,
        ...SEM_DESCONTO,
    };

    const falas = { confirmados: [], modelo: SEM_MODELO, recado: null, pergunta: null };

    it("aplica as operações no rascunho atual antes de comparar", () => {
        const saida = {
            intencao: "alterar" as const,
            operacoes: [{ ...alteracao, valor_unitario_reais: 30 }],
            ...falas,
        };

        expect(erradas(ComparacaoUtil.compararEdicao(saida, caso))).toEqual([]);
    });

    it("ignora as operações quando a intenção não é alterar", () => {
        const saida = {
            intencao: "confirmar" as const,
            operacoes: [{ ...alteracao, valor_unitario_reais: 30 }],
            ...falas,
        };

        expect(erradas(ComparacaoUtil.compararEdicao(saida, caso))).toEqual([
            "intencao",
            "itens[1].valor_unitario_centavos",
            "total_centavos",
        ]);
    });
});

describe("modelo do PDF", () => {
    const caso: CasoExtracao = {
        ...CASO_EXTRACAO,
        esperado: {
            tem_pedido: false,
            orcamentos: [],
            pergunta: false,
            modelo: {
                proposta: "nada",
                mudancas: [{ campo: "cor_principal" }, { campo: "layout", valor: "classico" }],
            },
        },
    };
    const comparar = (cor: string, layout: string) => {
        const mudancas = [
            { campo: "layout" as const, valor: layout, nome_cor: "" },
            { campo: "cor_principal" as const, valor: cor, nome_cor: "vermelho" },
        ];

        return erradas(
            ComparacaoUtil.compararExtracao(
                { ...montarSaida(), tem_pedido: false, orcamentos: [], modelo: { proposta: "nada", mudancas } },
                caso,
            ),
        );
    };

    it("aceita qualquer tom válido e exige o resto igual", () => {
        expect(comparar("#a3302a", "classico")).toEqual([]);
        expect(comparar("vermelho", "classico")).toEqual(["modelo.mudancas"]);
        expect(comparar("#a3302a", "moderno")).toEqual(["modelo.mudancas"]);
    });
});

describe("tarefas do catálogo", () => {
    const saida: SaidaIa<"resposta_catalogo"> = {
        decisao: "guardar",
        itens: [
            { item: 1, preco_reais: 30 },
            { item: 2, preco_reais: null },
            { item: 3, preco_reais: null },
        ],
        tem_outro_pedido: false,
        recado: null,
        pergunta: null,
    };
    const listarErrados = async (resposta: SaidaIa<"resposta_catalogo">) => {
        const [caso] = await ExecucaoUtil.carregarCasos("resposta_catalogo", ["preco-corrigido"]);

        return ComparacaoUtil.compararResposta(resposta, caso as CasoResposta)
            .filter(({ ok }) => !ok)
            .map(({ campo }) => campo);
    };

    it("confere a decisão, os itens com o preço final e o que a IA diz", async () => {
        expect(await listarErrados(saida)).toEqual([]);
        expect(await listarErrados({ ...saida, itens: saida.itens.slice(1) })).toEqual(["itens"]);
        expect(await listarErrados({ ...saida, recado: "Guardei!" })).toEqual(["recado"]);
        expect(await listarErrados({ ...saida, decisao: "nada" })).toEqual(["decisao", "itens"]);
    });

    it("item sem correspondência na saída vale como nenhum", async () => {
        const casos = await ExecucaoUtil.carregarCasos("correspondencia_catalogo", ["medida-diferente"]);
        const [verificacao] = ComparacaoUtil.compararCorrespondencia(
            { correspondencias: [] },
            casos[0] as CasoCorrespondencia,
        );

        expect(verificacao!.ok).toBe(true);
    });
});

describe("conferirTotaisDoCaso", () => {
    it("recusa o caso cujo total não bate com os itens", () => {
        const orcamento = { ...CASO_EXTRACAO.esperado.orcamentos[0]!, total_centavos: 91000 };

        expect(ComparacaoUtil.conferirTotaisDoCaso(orcamento)).toMatch(/91035/);
    });
});

describe("casos do repositório", () => {
    it.each(TAREFAS_AVALIADAS)("%s: todos válidos e coerentes", async (tarefa) => {
        const casos = await ExecucaoUtil.carregarCasos(tarefa, []);

        expect(casos.length).toBeGreaterThan(0);
        expect(new Set(casos.map(({ id }) => id)).size).toBe(casos.length);

        for (const caso of casos) {
            expect(ExecucaoUtil.montarTexto(caso)).toMatch(/<(mensagens|itens|planilha)>|da foto/);
        }
    });
});
