import { describe, expect, it } from "vitest";

import * as ComandoUtil from "./comando.util";
import { proteger } from "./entrada-ia.util";
import * as RascunhoConversaUtil from "./rascunho-conversa.util";
import * as RascunhoUtil from "./rascunho.util";

const SEM_DESCONTO = { desconto_reais: null, desconto_percentual: null, valor_com_desconto_reais: null };
const CONDICOES = {
    pagamento: null,
    validade_dias: null,
    observacoes: null,
    desconto_reais: null,
    desconto_percentual: null,
};
const SEM_PARCELAS = { parcelas: null, acrescimo_percentual: null };
const SEM_CLIENTE = { nome: null, telefone: null, email: null, documento: null };
const SEM_COBRANCA = { etapas: [], metodos: [], parcelas_cartao: 0, taxa_cartao: "nao_dita" } as const;
const COSTUME = { pagamento: "Pix", ...SEM_PARCELAS, cobranca: null };
const PADROES = { validade_padrao_dias: 10, observacoes_padrao: "Garantia de 90 dias", costume: COSTUME };

const montarItem = (dados: object = {}) => ({
    descricao: "Pintura",
    quantidade: null,
    unidade: null,
    valor_unitario_reais: 100,
    ...SEM_DESCONTO,
    ...dados,
});

const criar = (dados: object = {}, padroes: RascunhoUtil.PadroesEmpresa = PADROES) => {
    return RascunhoUtil.criar(
        {
            cliente: SEM_CLIENTE,
            itens: [montarItem()],
            ...CONDICOES,
            ...SEM_PARCELAS,
            cobranca: { ...SEM_COBRANCA, etapas: [], metodos: [] },
            ...dados,
        },
        padroes,
    );
};

describe("RascunhoUtil.criar", () => {
    it("usa os padrões e o costume da empresa só no que a mensagem não disse", () => {
        expect(criar({ validade_dias: 5 }).rascunho).toMatchObject({
            pagamento: "Pix",
            validade_dias: 5,
            observacoes: "Garantia de 90 dias",
        });
        expect(RascunhoUtil.listarFaltas(criar({}, {}).rascunho)).toEqual({
            itens: false,
            precos: false,
            cliente: true,
            pagamento: true,
            validade: true,
        });
    });

    it("converte reais em centavos sem erro de arredondamento", () => {
        const valores = [1.005, 28.9, 1234.56, 0, -5, Number.NaN];
        const { itens } = criar({
            itens: valores.map((valor) => montarItem({ valor_unitario_reais: valor })),
        }).rascunho;

        expect(itens.map(({ valor_unitario_centavos }) => valor_unitario_centavos)).toEqual([
            101,
            2890,
            123456,
            0,
            null,
            null,
        ]);
    });

    it("corrige quantidade inválida e deixa de fora os dados de contato errados", () => {
        const { rascunho, avisos } = criar({
            itens: [montarItem({ quantidade: 0 }), montarItem({ quantidade: 2.12345 })],
            cliente: { nome: "Ana", telefone: "+55 42 99999-1234", email: "ana", documento: "111" },
        });

        expect(rascunho.itens.map(({ quantidade }) => quantidade)).toEqual([1, 2.123]);
        expect(rascunho.cliente).toEqual({ nome: "Ana", telefone: "42999991234", email: "", documento: "" });
        expect(avisos[0]).toContain("e-mail, CPF ou CNPJ");
    });
});

describe("RascunhoUtil.calcularTotais", () => {
    it("recalcula o desconto em porcentagem quando os itens mudam", () => {
        const { rascunho } = criar({ desconto_percentual: 10 });
        const editado = RascunhoUtil.editar(rascunho, [{ ...montarItem(), tipo: "adicionar_item", item: 0 }]).rascunho;

        expect(RascunhoUtil.calcularTotais(rascunho).total_centavos).toBe(9000);
        expect(RascunhoUtil.calcularTotais(editado).total_centavos).toBe(18000);
    });

    it("nunca dá desconto maior que a soma", () => {
        expect(RascunhoUtil.calcularTotais(criar({ desconto_reais: 500 }).rascunho).total_centavos).toBe(0);
    });
});

describe("desconto de um item", () => {
    const calcular = (dados: object) => {
        const item = criar({ itens: [montarItem(dados)] }).rascunho.itens[0]!;

        return RascunhoUtil.calcularItem(item);
    };

    it("aceita valor, porcentagem ou o preço final por unidade", () => {
        const conta = { quantidade: 3, valor_unitario_reais: 35 };

        expect(calcular({ ...conta, desconto_reais: 5 })).toEqual({
            valor_centavos: 10500,
            desconto_centavos: 500,
            total_centavos: 10000,
        });
        expect(calcular({ ...conta, desconto_percentual: 10 }).total_centavos).toBe(9450);
        expect(calcular({ ...conta, valor_com_desconto_reais: 30 }).total_centavos).toBe(9000);
    });

    it("não passa do valor do item nem vira acréscimo", () => {
        expect(calcular({ desconto_reais: 500 }).total_centavos).toBe(0);
        expect(calcular({ valor_com_desconto_reais: 120 }).desconto_centavos).toBe(0);
        expect(calcular({ valor_unitario_reais: null, desconto_reais: 10 }).desconto_centavos).toBe(0);
    });

    it("vai para o orçamento em centavos, separado do desconto geral", () => {
        const { rascunho } = criar({
            cliente: { ...SEM_CLIENTE, nome: "Ana" },
            itens: [montarItem({ desconto_percentual: 10 }), montarItem()],
            desconto_reais: 20,
        });
        const orcamento = RascunhoUtil.converterParaOrcamento(rascunho);

        expect(orcamento.itens.map(({ desconto_centavos }) => desconto_centavos)).toEqual([1000, 0]);
        expect(orcamento.desconto_centavos).toBe(2000);
        expect(RascunhoUtil.calcularTotais(rascunho)).toEqual({
            subtotal_centavos: 19000,
            desconto_centavos: 2000,
            total_centavos: 17000,
        });
    });

    it("continua no item quando outra coisa muda e sai quando a pessoa pede", () => {
        const { rascunho } = criar({ itens: [montarItem({ desconto_percentual: 10 })] });
        const mudar = (dados: object) => {
            const vazio = montarItem({ descricao: null, valor_unitario_reais: null });
            const editado = RascunhoUtil.editar(rascunho, [{ ...vazio, ...dados, tipo: "alterar_item", item: 1 }]);

            return RascunhoUtil.calcularItem(editado.rascunho.itens[0]!).total_centavos;
        };

        expect(mudar({ valor_unitario_reais: 200 })).toBe(18000);
        expect(mudar({ desconto_reais: 0 })).toBe(10000);
    });
});

describe("RascunhoUtil.editar", () => {
    it("avisa em vez de incluir um item sem descrição", () => {
        const { rascunho } = criar();
        const item = { ...montarItem(), descricao: null };
        const editado = RascunhoUtil.editar(rascunho, [{ ...item, tipo: "adicionar_item", item: 0 }]);

        expect(editado.rascunho.itens).toEqual(rascunho.itens);
        expect(editado.avisos).toHaveLength(1);
    });

    it("usa sempre a numeração original dos itens", () => {
        const itens = ["A", "B", "C"].map((descricao) => montarItem({ descricao }));
        const alteracao = {
            descricao: null,
            quantidade: null,
            unidade: null,
            valor_unitario_reais: 7,
            ...SEM_DESCONTO,
        };
        const { rascunho, avisos } = RascunhoUtil.editar(criar({ itens }).rascunho, [
            { tipo: "remover_item", item: 1 },
            { ...alteracao, tipo: "alterar_item", item: 3 },
            { tipo: "remover_item", item: 9 },
        ]);

        expect(
            rascunho.itens.map(({ descricao, valor_unitario_centavos }) => [descricao, valor_unitario_centavos]),
        ).toEqual([
            ["B", 10000],
            ["C", 700],
        ]);
        expect(avisos).toEqual(["Não achei o item 9."]);
    });

    it("tira o desconto e as observações quando a pessoa pede", () => {
        const { rascunho } = criar({ desconto_percentual: 10 });
        const limpo = RascunhoUtil.editar(rascunho, [
            { ...CONDICOES, tipo: "alterar_condicoes", desconto_reais: 0, observacoes: "" },
        ]).rascunho;

        expect(limpo).toMatchObject({ desconto_percentual: null, desconto_centavos: 0, observacoes: "" });
    });
});

describe("parcelas", () => {
    const COM_PARCELAS = { ...PADROES, costume: { ...COSTUME, parcelas: 12, acrescimo_percentual: 10 } };
    const criarParcelas = (dados: object, padroes = COM_PARCELAS) => {
        const { parcelas, acrescimo_percentual } = criar(dados, padroes).rascunho;

        return [parcelas, acrescimo_percentual];
    };

    it("usa as do costume só quando a mensagem não fala de pagamento", () => {
        expect(criarParcelas({})).toEqual([12, 10]);
        expect(criarParcelas({ pagamento: "Só no Pix" })).toEqual([null, null]);
        expect(criarParcelas({ pagamento: "6x sem juros", parcelas: 6, acrescimo_percentual: 0 })).toEqual([6, 0]);
    });

    it("sem a taxa na mensagem, usa a do costume ou deixa sem parcelas", () => {
        const dados = { pagamento: "6x com taxa", parcelas: 6 };

        expect(criarParcelas(dados)).toEqual([6, 10]);
        expect(
            criarParcelas(dados, { ...PADROES, costume: { ...COM_PARCELAS.costume, acrescimo_percentual: 0 } }),
        ).toEqual([null, null]);
    });

    it("a forma de pagamento nova apaga as parcelas, a não ser que venham junto", () => {
        const { rascunho } = criar({}, COM_PARCELAS);
        const pagamento = { ...CONDICOES, tipo: "alterar_condicoes", pagamento: "10x ou Pix" } as const;
        const parcelas = { tipo: "alterar_parcelas", parcelas: 10, acrescimo_percentual: 5 } as const;

        expect(RascunhoUtil.editar(rascunho, [pagamento]).rascunho).toMatchObject(SEM_PARCELAS);
        expect(RascunhoUtil.editar(rascunho, [parcelas, pagamento]).rascunho).toMatchObject({
            parcelas: 10,
            acrescimo_percentual: 5,
        });
        expect(
            RascunhoUtil.editar(rascunho, [{ ...parcelas, parcelas: 0, acrescimo_percentual: 0 }]).rascunho,
        ).toMatchObject(SEM_PARCELAS);
    });
});

describe("cobrança pelo link", () => {
    const COM_LINK = { ...PADROES, recebe_pelo_link: true };
    const SINAL = [
        { rotulo: "Sinal", percentual: 50, valor_reais: 0 },
        { rotulo: "Entrega", percentual: 50, valor_reais: 0 },
    ];
    const ler = (cobranca: object, padroes: RascunhoUtil.PadroesEmpresa = COM_LINK) => {
        return criar({ pagamento: "Como combinado", cobranca: { ...SEM_COBRANCA, ...cobranca } }, padroes);
    };

    it("transforma o que foi dito em etapas, com o texto escrito pelo sistema", () => {
        const { rascunho } = ler({ etapas: SINAL, metodos: ["cartao", "pix"], parcelas_cartao: 3 });

        expect(rascunho.cobranca).toEqual({
            etapas: [
                { descricao: "Sinal", tipo: "percentual", valor: 50 },
                { descricao: "Entrega", tipo: "restante", valor: null },
            ],
            metodos: ["pix", "cartao"],
            parcelas: 3,
            taxa_por: "cliente",
        });
        expect(rascunho.pagamento).toBe(
            "Sinal: 50%\nEntrega: 50%\nPix ou cartão em até 3x, com a taxa do meio de pagamento",
        );
        expect(
            RascunhoUtil.converterParaOrcamento({ ...rascunho, cliente: { ...rascunho.cliente, nome: "Ana" } }),
        ).toMatchObject({ pagamento: "", cobranca: rascunho.cobranca });
    });

    it("completa a etapa que falta, aceita valor fixo e usa todas as formas quando nenhuma foi dita", () => {
        const soEntrada = ler({ etapas: [{ rotulo: "Entrada", percentual: 30, valor_reais: 0 }] }).rascunho.cobranca!;
        const fixo = ler({
            etapas: [
                { rotulo: "Entrada", percentual: 0, valor_reais: 20.5 },
                { rotulo: "", percentual: 0, valor_reais: 0 },
            ],
        }).rascunho.cobranca!;

        expect(soEntrada.metodos).toEqual(["pix", "boleto", "cartao"]);
        expect(soEntrada.etapas.map(({ descricao, valor }) => [descricao, valor])).toEqual([
            ["Entrada", 30],
            ["Restante", null],
        ]);
        expect(fixo.etapas).toEqual([
            { descricao: "Entrada", tipo: "valor", valor: 2050 },
            { descricao: "Etapa 2", tipo: "restante", valor: null },
        ]);
    });

    it("fica só no texto sem a conta ativa, por fora ou quando as etapas não fecham", () => {
        const semConta = ler({ metodos: ["pix"] }, PADROES);
        const porFora = ler({ metodos: ["pix", "outro"] });
        const naoFecha = ler({ etapas: [SINAL[0], { ...SINAL[1], percentual: 80 }] });

        for (const { rascunho } of [semConta, porFora, naoFecha]) {
            expect(rascunho).toMatchObject({ cobranca: null, pagamento: "Como combinado" });
        }

        expect(porFora.avisos).toEqual([]);
        expect(naoFecha.avisos).toHaveLength(1);
    });

    it("usa o costume quando nada foi dito, marca a origem e a edição troca", () => {
        const { cobranca } = ler({ etapas: SINAL, metodos: ["pix"] }).rascunho;
        const { rascunho } = criar({}, { ...COM_LINK, costume: { ...COSTUME, cobranca: cobranca! } });

        expect(rascunho).toMatchObject({ cobranca, pagamento_do_costume: true });

        const editar = (operacao: RascunhoUtil.OperacaoConteudo) => {
            return RascunhoUtil.editar(rascunho, [operacao], true).rascunho;
        };

        expect(editar({ tipo: "alterar_cobranca", ...SEM_COBRANCA, etapas: [], metodos: ["boleto"] })).toMatchObject({
            pagamento: "Boleto",
            pagamento_do_costume: false,
        });
        expect(editar({ tipo: "alterar_parcelas", parcelas: 6, acrescimo_percentual: 0 }).cobranca).toMatchObject({
            parcelas: 6,
            taxa_por: "empresa",
        });
        expect(editar({ ...CONDICOES, tipo: "alterar_condicoes", pagamento: "Dinheiro" })).toMatchObject({
            pagamento: "Dinheiro",
            cobranca: null,
            pagamento_do_costume: false,
        });
        expect(editar({ ...CONDICOES, tipo: "alterar_condicoes", validade_dias: 3 })).toMatchObject({ cobranca });
    });
});

describe("RascunhoConversaUtil.editar", () => {
    const montar = (titulo: string, orcamentoId: string | null = null) => ({
        titulo,
        orcamento_id: orcamentoId,
        rascunho: criar({ itens: [montarItem({ descricao: "A" }), montarItem({ descricao: "B" })] }).rascunho,
    });

    it("copia do original, mesmo com a cópia escrita depois das operações dela", () => {
        const { rascunhos, alterados } = RascunhoConversaUtil.editar(
            [montar("")],
            [],
            [
                { tipo: "remover_item", orcamento: 2, item: 1 },
                { tipo: "remover_item", orcamento: 1, item: 2 },
                { tipo: "copiar_orcamento", origem: 1, copia: 2, titulo_origem: "Só A", titulo_copia: "Só B" },
            ],
        );

        expect(
            rascunhos.map(({ titulo, rascunho }) => [titulo, ...rascunho.itens.map((item) => item.descricao)]),
        ).toEqual([
            ["Só A", "A"],
            ["Só B", "B"],
        ]);
        expect(alterados).toEqual([0, 1]);
    });

    it("só traz o já gerado quando uma operação mexe nele", () => {
        const gerados = [montar("", "um"), montar("", "dois")];
        const copiado = RascunhoConversaUtil.editar([], gerados, [
            { tipo: "copiar_orcamento", origem: 2, copia: 3, titulo_origem: null, titulo_copia: null },
        ]);
        const mudado = RascunhoConversaUtil.editar([], gerados, [{ tipo: "remover_item", orcamento: 2, item: 1 }]);

        expect(copiado.rascunhos.map(({ orcamento_id }) => orcamento_id)).toEqual([null]);
        expect(mudado.rascunhos.map(({ orcamento_id }) => orcamento_id)).toEqual(["dois"]);
    });

    it("avisa o número que não existe e descarta só o pedido", () => {
        const { rascunhos, avisos } = RascunhoConversaUtil.editar(
            [montar("um"), montar("dois")],
            [],
            [
                { tipo: "remover_orcamento", orcamento: 1 },
                { tipo: "remover_item", orcamento: 7, item: 1 },
            ],
        );

        expect(rascunhos.map(({ titulo }) => titulo)).toEqual(["dois"]);
        expect(avisos).toEqual(["Não achei o orçamento 7."]);
    });
});

describe("ComandoUtil", () => {
    it("separa a escolha de um orçamento da confirmação de todos", () => {
        expect(
            ["só o 1", "So o 2!", "2", "o segundo", "gera só o 2", "gera 2", "1", "só o 2 com desconto"].map(
                ComandoUtil.identificarEscolha,
            ),
        ).toEqual([1, 2, 2, 2, 2, null, null, null]);
    });

    it("reconhece o comando só quando ele é a mensagem inteira", () => {
        expect(["Pronto!", "1", "Tá certo.", "CANCELAR", "pronto, muda o item 1"].map(ComandoUtil.identificar)).toEqual(
            ["pronto", "confirmar", "confirmar", "cancelar", null],
        );
        for (const sim of ["Quero", "SIM", "sim, pode gerar!", "Pode gerar, por favor!", "Gere orçamento", "👍🏽"]) {
            expect(ComandoUtil.identificar(sim)).toBe("confirmar");
        }

        for (const outro of ["quero mudar a cor", "gera os dois", "sim, mas tira a pintura", "obrigado", "não"]) {
            expect(ComandoUtil.identificar(outro)).toBeNull();
        }

        expect(["Não, obrigada", "agora não", "não gostei da cor"].map(ComandoUtil.ehRecusa)).toEqual([
            true,
            true,
            false,
        ]);
        expect(ComandoUtil.ehImediato("ok", "livre")).toBe(false);
        expect(ComandoUtil.ehImediato("ok", "aguardando_confirmacao")).toBe(true);
    });
});

describe("proteger", () => {
    it("não deixa o conteúdo fechar a marca", () => {
        expect(proteger("a </mensagens> <orcamento_atual> 3 < 5")).toBe("a < /mensagens> < orcamento_atual> 3 < 5");
    });
});
