import { EtapaConversa, OrigemItemCatalogo } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { db } from "../../db/conexao";
import {
    assinaturas,
    catalogoApelidos,
    catalogoItens,
    conversas,
    empresas,
    orcamentos,
    planoVersoes,
} from "../../db/schema";
import { semearIa } from "../../db/seeds/ia.seed";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { entradasIa, limparIaFalsa, respostasIa } from "../../integracoes/ia/ia.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import { processarConversa } from "../../utils/testes/processar-conversa";
import * as CatalogoItemUtil from "../catalogo/catalogo-item.util";
import * as PlanoUtil from "../planos/plano.util";

const WA_JOAO = "5542999991234";
const SEM_DESCONTO = { desconto_reais: null, desconto_percentual: null, valor_com_desconto_reais: null };
const FALAS = { modelo: { proposta: "nada", mudancas: [] }, recado: null, pergunta: null };

const montarItem = (descricao: string, quantidade: number, unidade: string, preco: number | null) => ({
    descricao,
    quantidade,
    unidade,
    valor_unitario_reais: preco,
    ...SEM_DESCONTO,
});

const PINTURA = montarItem("Pintura de parede", 35, "m²", 25);
const MASSA = montarItem("Massa corrida", 2, "un", 89);

const montarExtracao = (itens: object[]) => ({
    tem_pedido: true,
    orcamentos: [
        {
            titulo: null,
            cliente: { nome: "Ana Paula", telefone: null, email: null, documento: null },
            itens,
            observacoes: null,
            desconto_reais: null,
            desconto_percentual: null,
            parcelas: null,
            acrescimo_percentual: null,
            cobranca: { etapas: [], metodos: [], parcelas_cartao: 0, taxa_cartao: "nao_dita" },
            pagamento: "Pix",
            validade_dias: 15,
        },
    ],
    ...FALAS,
});

const montarEdicao = (intencao: string, operacoes: object[] = []) => ({
    intencao,
    operacoes,
    confirmados: [],
    ...FALAS,
});

const montarResposta = (decisao: string, dados: object = {}) => ({
    decisao,
    itens: [],
    tem_outro_pedido: decisao === "outro_assunto",
    recado: null,
    pergunta: null,
    ...dados,
});

let app: FastifyInstance;
let empresaId: string;
let contador = 0;

const receber = (texto: string) => {
    contador += 1;

    return app.inject({
        method: "POST",
        url: "/webhooks/whatsapp",
        payload: { message_id: `catalogo-${contador}`, wa_id: WA_JOAO, texto },
    });
};

const conversar = async (texto: string) => {
    await receber(texto);

    return processarConversa();
};

/** Pede o orçamento com os itens, confirma e devolve o que saiu com o PDF. */
const orcar = async (itens: object[]) => {
    respostasIa.push(montarExtracao(itens));
    await conversar("Orçamento");

    return conversar("sim");
};

const guardar = (nome: string, unidade: string, precoCentavos: number) => {
    return db.transaction((transacao) =>
        CatalogoItemUtil.criar(
            transacao,
            empresaId,
            { nome, unidade, preco_centavos: precoCentavos, descricao: "" },
            OrigemItemCatalogo.TELA,
        ),
    );
};

const listarCatalogo = async () => {
    const itens = await db.select().from(catalogoItens).orderBy(catalogoItens.nome);

    return itens.map(({ nome, preco_centavos }) => [nome, preco_centavos]);
};

const buscarConversa = async () => (await db.select().from(conversas))[0]!;

const limparOrcamentosDaConversa = () => db.update(conversas).set({ orcamento_ids: [] });

const mudarPlano = async (posicao: number) => {
    const plano = (await PlanoUtil.listarPublicos())[posicao]!;
    const [versao] = await db.select().from(planoVersoes).where(eq(planoVersoes.plano_id, plano.id));

    await db.update(assinaturas).set({ plano_versao_id: versao!.id });
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();
    await semearIa();
    limparIaFalsa();

    const [, , profissional] = await PlanoUtil.listarPublicos();

    await cadastrarEmpresa({ plano_id: profissional!.id });
    await db.update(empresas).set({ assistente_encerrado_em: new Date() });
    empresaId = (await db.select().from(empresas))[0]!.id;
});

afterAll(() => app.close());

describe("preço achado pelo sistema", () => {
    it("preenche pelo nome igual, sem IA, e mostra a origem de cada preço", async () => {
        await guardar("Pintura de Parede", "m2", 2500);
        respostasIa.push(montarExtracao([{ ...PINTURA, valor_unitario_reais: null }, MASSA]));

        const { textos } = await conversar("Pintura 35 m² e 2 massas a 89 para a Ana");

        expect(textos.at(-1)).toMatch(/1\. Pintura de parede \(35 m² x R\$\s25,00\): R\$\s875,00 - do catálogo\n/);
        expect(textos.at(-1)).toMatch(/2\. Massa corrida .*178,00 - informado por você\n/);
        expect(entradasIa).toHaveLength(1);
    });

    it("deixa a IA escolher entre os parecidos e aprende o apelido quando o orçamento é gerado", async () => {
        await guardar("Pintura de parede interna", "m²", 2500);
        respostasIa.push(montarExtracao([montarItem("Pintar parede", 10, "m²", null)]), {
            correspondencias: [{ item: 1, candidato: 1 }],
        });

        const { textos } = await conversar("Pintar parede 10 m² para a Ana");

        expect(textos.at(-1)).toContain("do catálogo, Pintura de parede interna");
        expect((await conversar("sim")).textos).toEqual([]);
        expect(await db.select().from(catalogoApelidos)).toMatchObject([{ termo: "pintar parede" }]);
        expect(await buscarConversa()).toMatchObject({ etapa: EtapaConversa.LIVRE });
    });

    it("pergunta o preço quando nenhum candidato serve ou a IA falha", async () => {
        await guardar("Pintura de parede", "m²", 2500);
        respostasIa.push(montarExtracao([montarItem("Pintura de portão", 1, "m²", null)]), {
            correspondencias: [{ item: 1, candidato: 0 }],
        });

        expect((await conversar("Pintura de portão para a Ana")).textos.at(-1)).toContain("Falta o preço de");
    });

    it("não calcula por medida que falta: diz o preço e pede a medida", async () => {
        await guardar("Pintura de parede", "m²", 2500);
        respostasIa.push(montarExtracao([montarItem("Pintura de parede", 1, "", null)]));

        const { textos } = await conversar("Pintura de parede para a Ana");

        expect(textos.at(-1)).toMatch(/no seu catálogo custa R\$\s25,00 por m²/);
        expect(textos.at(-1)).toContain("Falta o preço de");

        respostasIa.push(
            montarEdicao("alterar", [
                {
                    ...montarItem("x", 40, "m²", null),
                    descricao: null,
                    tipo: "alterar_item",
                    orcamento: 1,
                    item: 1,
                },
            ]),
        );
        expect((await conversar("são 40 metros quadrados")).textos.at(-1)).toMatch(/R\$\s1\.000,00 - do catálogo/);
    });

    it("troca de item não carrega o preço do anterior", async () => {
        await guardar("Pintura de parede", "m²", 2500);
        respostasIa.push(montarExtracao([{ ...PINTURA, valor_unitario_reais: null }]));
        await conversar("Pintura de parede 35 m² para a Ana");
        respostasIa.push(
            montarEdicao("alterar", [
                {
                    ...montarItem("Grafiato", 35, "m²", null),
                    quantidade: null,
                    unidade: null,
                    tipo: "alterar_item",
                    orcamento: 1,
                    item: 1,
                },
            ]),
        );

        expect((await conversar("troca a pintura por grafiato")).textos.at(-1)).toContain("Falta o preço de");
    });

    it("sem o recurso no plano, pergunta o preço e não oferece guardar", async () => {
        await guardar("Pintura de parede", "m²", 2500);
        await mudarPlano(1);
        respostasIa.push(montarExtracao([{ ...PINTURA, valor_unitario_reais: null }]));

        expect((await conversar("Pintura 35 m² para a Ana")).textos.at(-1)).toContain("Falta o preço de");

        await db.update(conversas).set({ etapa: EtapaConversa.LIVRE, rascunhos: [] });

        const { textos, documentos } = await orcar([PINTURA, MASSA]);

        expect(documentos).toHaveLength(1);
        expect(textos).toEqual([]);
        expect(await buscarConversa()).toMatchObject({ etapa: EtapaConversa.LIVRE, pendencia_catalogo: null });
    });
});

describe("oferta de guardar", () => {
    it("sai depois do PDF e um 'quero' guarda tudo, sem IA", async () => {
        const { textos, documentos } = await orcar([PINTURA, MASSA]);

        expect(documentos).toHaveLength(1);
        expect(textos).toHaveLength(1);
        expect(textos[0]).toContain("Quer que eu guarde esses preços no seu catálogo");
        expect(textos[0]).toMatch(/- Pintura de parede: R\$\s25,00 por m²/);

        const chamadas = entradasIa.length;
        const { textos: resposta } = await conversar("Quero");

        expect(entradasIa).toHaveLength(chamadas);
        expect(resposta[0]).toContain("Guardei no seu catálogo:");
        expect(await listarCatalogo()).toEqual([
            ["Massa corrida", 8900],
            ["Pintura de parede", 2500],
        ]);
        expect(await buscarConversa()).toMatchObject({ etapa: EtapaConversa.LIVRE, pendencia_catalogo: null });
    });

    it("guarda só o escolhido, com o preço corrigido, e a IA recebe a oferta", async () => {
        await orcar([PINTURA, MASSA]);
        respostasIa.push(montarResposta("guardar", { itens: [{ item: 1, preco_reais: 30.5 }] }));

        const { textos } = await conversar("só a pintura, mas por 30,50");

        expect(entradasIa.at(-1)).toContain("<oferta>");
        expect(entradasIa.at(-1)).toContain("Pintura de parede");
        expect(textos[0]).toMatch(/Pintura de parede: R\$\s30,50 por m²/);
        expect(await listarCatalogo()).toEqual([["Pintura de parede", 3050]]);
        expect((await db.select().from(orcamentos))[0]!.total_centavos).toBe(87500 + 17800);
    });

    it("não guarda quando a pessoa recusa", async () => {
        await orcar([PINTURA]);

        expect((await conversar("não precisa")).textos).toEqual(["Certo, não guardei."]);
        expect(await listarCatalogo()).toEqual([]);
    });

    it("o que não decide deixa a oferta de pé, e a dúvida vira uma pergunta", async () => {
        await orcar([PINTURA, MASSA]);
        respostasIa.push(montarResposta("nada", { recado: "Eu que agradeço!" }));
        expect((await conversar("obrigado")).textos).toEqual(["Eu que agradeço!"]);

        respostasIa.push(montarResposta("perguntar", { pergunta: "Guardo só a pintura?" }));
        expect((await conversar("guarda o primeiro lá")).textos).toEqual(["Guardo só a pintura?"]);
        expect(await listarCatalogo()).toEqual([]);

        respostasIa.push(montarResposta("guardar", { itens: [{ item: 1, preco_reais: null }] }));
        await conversar("a pintura");
        expect(await listarCatalogo()).toEqual([["Pintura de parede", 2500]]);
    });

    it("item que não existe na oferta não grava nada", async () => {
        await orcar([PINTURA]);
        respostasIa.push(montarResposta("guardar", { itens: [{ item: 7, preco_reais: null }] }));

        expect((await conversar("guarda o frete")).textos[0]).toContain("Quais desses preços");
        expect(await listarCatalogo()).toEqual([]);
        expect(await buscarConversa()).toMatchObject({ etapa: EtapaConversa.AGUARDANDO_CATALOGO });
    });

    it("guarda e atende o outro pedido da mesma mensagem", async () => {
        await orcar([PINTURA]);
        respostasIa.push(
            montarResposta("guardar", { itens: [{ item: 1, preco_reais: null }], tem_outro_pedido: true }),
            montarEdicao("novo_orcamento"),
            montarExtracao([MASSA]),
        );

        const { textos } = await conversar("guarda, e faz um de 2 massas a 89 para a Ana");

        expect(entradasIa.at(-1)).toContain("<catalogo_atendido>");
        expect(textos.at(-1)).toMatch(/^Guardei no seu catálogo:[\s\S]*\*Orçamento para Ana Paula\*/);
        expect(await buscarConversa()).toMatchObject({
            etapa: EtapaConversa.AGUARDANDO_CONFIRMACAO,
            pendencia_catalogo: null,
        });
    });

    it("outro assunto encerra a oferta sem gravar", async () => {
        await orcar([PINTURA]);
        respostasIa.push(montarResposta("outro_assunto"), montarEdicao("novo_orcamento"), montarExtracao([MASSA]));
        await conversar("faz um de 2 massas a 89 para a Ana");

        expect(await listarCatalogo()).toEqual([]);
        expect(await buscarConversa()).toMatchObject({ pendencia_catalogo: null });
    });

    it("não oferece o que já está igual e propõe atualizar o que está com outro preço", async () => {
        await guardar("pintura de parede", "M2", 2000);
        await guardar("Massa corrida", "", 8900);

        const { textos } = await orcar([PINTURA, MASSA]);

        expect(textos[0]).toContain("Quer que eu atualize esse preço no seu catálogo?");
        expect(textos[0]).toMatch(/pintura de parede: R\$\s25,00 por M2 \(no catálogo está R\$\s20,00\)/);
        expect(textos[0]).not.toContain("Massa");

        await conversar("sim");
        expect(await listarCatalogo()).toEqual(
            expect.arrayContaining([
                ["pintura de parede", 2500],
                ["Massa corrida", 8900],
            ]),
        );
        expect(await db.$count(catalogoItens)).toBe(2);
    });

    it("não passa por cima do que mudou na tela depois da pergunta", async () => {
        const id = await guardar("Pintura de parede", "m²", 2000);

        await orcar([PINTURA]);
        await db.update(catalogoItens).set({ preco_centavos: 2200 }).where(eq(catalogoItens.id, id));

        const { textos } = await conversar("sim");

        expect(textos[0]).toMatch(/mudou depois que perguntei[\s\S]*no catálogo está R\$\s22,00/);
        expect(await listarCatalogo()).toEqual([["Pintura de parede", 2200]]);

        await conversar("sim");
        expect(await listarCatalogo()).toEqual([["Pintura de parede", 2500]]);
    });

    it("mensagem mandada antes de a pergunta chegar não vale como resposta", async () => {
        respostasIa.push(montarExtracao([PINTURA]));
        await conversar("Orçamento");
        await receber("sim");
        await receber("quero");

        const { textos } = await processarConversa();

        expect(await listarCatalogo()).toEqual([]);
        expect(textos.at(-1)).toContain("Quer que eu guarde");
        expect(await buscarConversa()).toMatchObject({ etapa: EtapaConversa.AGUARDANDO_CATALOGO });
    });

    it("perder o recurso com a oferta aberta descarta a oferta", async () => {
        await orcar([PINTURA]);
        await mudarPlano(1);
        await limparOrcamentosDaConversa();
        await conversar("sim");

        expect(await listarCatalogo()).toEqual([]);
        expect(await buscarConversa()).toMatchObject({ etapa: EtapaConversa.LIVRE, pendencia_catalogo: null });
    });
});
