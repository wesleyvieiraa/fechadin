import { TarefaIa } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import * as EsquemaAnthropicUtil from "./esquema-anthropic.util";
import { TAREFAS_IA } from "./ia.tarefas";

const LIMITE_CAMPOS_COM_UNIAO = 16;

/** Conta como a API: só propriedades de objeto, sem o `anyOf` dos itens de uma lista. */
const contarUnioes = (no: unknown): number => {
    if (typeof no !== "object" || no === null) {
        return 0;
    }

    const propriedades = "properties" in no ? Object.values(no.properties as Record<string, object>) : [];
    const proprias = propriedades.filter((campo) => {
        return "anyOf" in campo || ("type" in campo && Array.isArray(campo.type));
    });

    return Object.values(no).reduce((total: number, filho) => total + contarUnioes(filho), proprias.length);
};

describe("adaptar", () => {
    it.each(Object.entries(TAREFAS_IA))("%s cabe no limite de uniões da Anthropic", async (_, { esquema }) => {
        const { jsonSchema } = EsquemaAnthropicUtil.adaptar(esquema);

        expect(contarUnioes(await jsonSchema)).toBeLessThanOrEqual(LIMITE_CAMPOS_COM_UNIAO);
    });

    it("devolve null no texto vazio, em qualquer nível, e mantém os outros valores", async () => {
        const { validate } = EsquemaAnthropicUtil.adaptar(TAREFAS_IA[TarefaIa.EXTRACAO_ORCAMENTO].esquema);
        const semDesconto = { desconto_reais: null, desconto_percentual: null };
        const item = { descricao: "Pintura", quantidade: null, valor_unitario_reais: 100, ...semDesconto };
        const parcelamento = { parcelas: null, acrescimo_percentual: null };
        const orcamento = {
            titulo: "",
            pagamento: "Pix",
            validade_dias: null,
            observacoes: null,
            ...parcelamento,
            ...semDesconto,
            cobranca: {
                etapas: [{ rotulo: "", percentual: 50, valor_reais: 0 }],
                metodos: ["pix"],
                parcelas_cartao: 0,
                taxa_cartao: "nao_dita",
            },
        };

        const resultado = await validate!({
            tem_pedido: true,
            orcamentos: [
                {
                    ...orcamento,
                    cliente: { nome: "Ana", telefone: "", email: "", documento: "" },
                    itens: [{ ...item, unidade: null, valor_com_desconto_reais: null }],
                },
            ],
            modelo: { proposta: "nada", mudancas: [{ campo: "logo", valor: "", nome_cor: "" }] },
            recado: "",
            pergunta: "Qual?",
        });

        expect(resultado).toMatchObject({
            success: true,
            value: {
                orcamentos: [
                    {
                        titulo: null,
                        pagamento: "Pix",
                        observacoes: null,
                        cliente: { nome: "Ana", telefone: null },
                        itens: [{ descricao: "Pintura", unidade: null, valor_unitario_reais: 100 }],
                    },
                ],
                modelo: { mudancas: [{ campo: "logo", valor: "", nome_cor: "" }] },
                recado: null,
                pergunta: "Qual?",
            },
        });
    });

    it("mantém o texto vazio que apaga a unidade e as observações", async () => {
        const { validate } = EsquemaAnthropicUtil.adaptar(TAREFAS_IA[TarefaIa.EDICAO_ORCAMENTO].esquema);
        const semDesconto = { desconto_reais: null, desconto_percentual: null };
        const item = { quantidade: 1, valor_unitario_reais: 2500, valor_com_desconto_reais: null, ...semDesconto };
        const condicoes = { pagamento: "", validade_dias: null, ...semDesconto };

        const resultado = await validate!({
            intencao: "alterar",
            operacoes: [
                { tipo: "alterar_item", orcamento: 1, item: 1, descricao: "", unidade: "", ...item },
                { tipo: "alterar_condicoes", orcamento: 1, observacoes: "", ...condicoes },
            ],
            confirmados: [],
            modelo: { proposta: "nada", mudancas: [] },
            recado: "",
            pergunta: "",
        });

        expect(resultado).toMatchObject({
            success: true,
            value: {
                operacoes: [
                    { descricao: null, unidade: "" },
                    { pagamento: null, observacoes: "" },
                ],
            },
        });
    });

    it("junta as operações numa forma só e descarta os campos que não são da escolhida", async () => {
        const { jsonSchema, validate } = EsquemaAnthropicUtil.adaptar(TAREFAS_IA[TarefaIa.EDICAO_ORCAMENTO].esquema);

        expect(await jsonSchema).toMatchObject({
            properties: { operacoes: { items: { type: "object", additionalProperties: false } } },
        });

        const resultado = await validate!({
            intencao: "alterar",
            operacoes: [
                { tipo: "remover_item", orcamento: 1, item: 2, nome: "", etapas: [], quantidade: null, parcelas: 0 },
            ],
            confirmados: [],
            modelo: { proposta: "nada", mudancas: [] },
            recado: "",
            pergunta: "",
        });

        expect(resultado).toMatchObject({ success: true });
        expect(resultado.success && resultado.value.operacoes).toEqual([
            { tipo: "remover_item", orcamento: 1, item: 2 },
        ]);
    });

    it("recusa a saída fora do schema", async () => {
        const { validate } = EsquemaAnthropicUtil.adaptar(TAREFAS_IA[TarefaIa.CORRECAO_TEXTO].esquema);

        expect(await validate!({ texto: 1 })).toMatchObject({ success: false });
    });
});
