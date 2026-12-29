import { COR_PADRAO_MARCA, EtapaConversa, StatusAssinatura, StatusMidia, StatusOrcamento } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { strToU8, zipSync } from "fflate";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import {
    assinaturas,
    conversas,
    empresas,
    iaUsos,
    mensagens,
    midias,
    orcamentoArquivos,
    orcamentos,
    orcamentoVersoes,
    templates,
} from "../../db/schema";
import { semearIa } from "../../db/seeds/ia.seed";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { filaEntrada } from "../../filas/filas";
import { arquivosEnviados } from "../../integracoes/armazenamento/armazenamento.falso";
import { entradasIa, limparIaFalsa, respostasIa } from "../../integracoes/ia/ia.falso";
import { paginasConvertidas } from "../../integracoes/pdf/pdf.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import { processarConversa } from "../../utils/testes/processar-conversa";
import * as MidiaUtil from "../midias/midia.util";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";
import * as PlanoUtil from "../planos/plano.util";

const WA_JOAO = "5542999991234";
const WA_MARIA = "5542988887777";

const CONDICOES_VAZIAS = {
    pagamento: null,
    validade_dias: null,
    observacoes: null,
    desconto_reais: null,
    desconto_percentual: null,
};
const SEM_DESCONTO = { desconto_reais: null, desconto_percentual: null, valor_com_desconto_reais: null };
const ITEM_VAZIO = { descricao: null, quantidade: null, unidade: null, valor_unitario_reais: null, ...SEM_DESCONTO };
const PINTURA = {
    descricao: "Pintura de parede",
    quantidade: 35,
    unidade: "m²",
    valor_unitario_reais: 28.9,
    ...SEM_DESCONTO,
};
const MASSA = { descricao: "Massa corrida", quantidade: 2, unidade: "un", valor_unitario_reais: 89, ...SEM_DESCONTO };

const montarOrcamento = (dados: object = {}) => ({
    titulo: null,
    cliente: { nome: "Ana Paula", telefone: null, email: null, documento: null },
    itens: [PINTURA, MASSA],
    ...CONDICOES_VAZIAS,
    parcelas: null,
    acrescimo_percentual: null,
    cobranca: { etapas: [], metodos: [], parcelas_cartao: 0, taxa_cartao: "nao_dita" },
    pagamento: "50% de sinal",
    validade_dias: 15,
    ...dados,
});

const SEM_MODELO = { proposta: "nada", mudancas: [] };

/** Pedido só sobre a aparência do PDF. */
const montarModelo = (mudancas: [string, string, string?][], proposta = "nada") => ({
    tem_pedido: false,
    orcamentos: [],
    modelo: {
        proposta,
        mudancas: mudancas.map(([campo, valor, nomeCor = ""]) => ({ campo, valor, nome_cor: nomeCor })),
    },
    recado: null,
    pergunta: null,
});

const montarExtracao = (dados: object = {}, falas: object = {}) => ({
    tem_pedido: true,
    orcamentos: [montarOrcamento(dados)],
    modelo: SEM_MODELO,
    recado: null,
    pergunta: null,
    ...falas,
});

/** Resposta da edição; a operação sem `orcamento` mexe no primeiro. */
const montarEdicao = (intencao: string, operacoes: object[] = [], falas: object = {}) => ({
    intencao,
    operacoes: operacoes.map((operacao) => ({ orcamento: 1, ...operacao })),
    confirmados: [],
    modelo: SEM_MODELO,
    recado: null,
    pergunta: null,
    ...falas,
});

let app: FastifyInstance;
let contador = 0;

const receber = (dados: object, waId = WA_JOAO) => {
    contador += 1;

    return app.inject({
        method: "POST",
        url: "/webhooks/whatsapp",
        payload: { message_id: `mensagem-${contador}`, wa_id: waId, ...dados },
    });
};

const conversar = async (texto: string, waId = WA_JOAO) => {
    await receber({ texto }, waId);

    return processarConversa();
};

const buscarConversa = async (waId = WA_JOAO) => {
    const [registro] = await db
        .select({ conversa: conversas })
        .from(conversas)
        .innerJoin(empresas, eq(empresas.id, conversas.empresa_id))
        .where(eq(empresas.wa_id, waId));

    return registro!.conversa;
};

const gerarOrcamento = async (waId = WA_JOAO) => {
    respostasIa.push(montarExtracao());
    await conversar("Pintura de 35 m² a 28,90 e massa para a Ana Paula", waId);

    return conversar("1", waId);
};

const buscarEmpresa = async () => {
    const [empresa] = await db.select({ empresa_id: empresas.id }).from(empresas).where(eq(empresas.wa_id, WA_JOAO));

    return empresa!;
};

/** Os provedores que falharam demais ficam pausados no Redis. */
const limparPausas = () =>
    redis.del("ia:pausa:anthropic", "ia:pausa:openai", "ia:falhas:anthropic", "ia:falhas:openai");

const desenharFoto = (cor: string) => {
    return sharp({ create: { width: 400, height: 300, channels: 3, background: cor } })
        .composite([
            { input: { create: { width: 200, height: 300, channels: 3, background: "#000000" } }, left: 0, top: 0 },
        ])
        .jpeg()
        .toBuffer();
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
    arquivosEnviados.clear();
    paginasConvertidas.length = 0;

    const [gratis, essencial] = await PlanoUtil.listarPublicos();

    await cadastrarEmpresa({ plano_id: essencial!.id });
    await cadastrarEmpresa({
        plano_id: gratis!.id,
        nome: "Maria",
        email: "maria@empresa.test",
        whatsapp: "42988887777",
    });
    // A configuração inicial tem os testes dela.
    await db.update(empresas).set({ assistente_encerrado_em: new Date() });
});

afterAll(() => app.close());

describe("POST /webhooks/whatsapp", () => {
    it("monta o orçamento, pede a confirmação e manda o PDF com o link", async () => {
        respostasIa.push(montarExtracao());

        const { textos } = await conversar("Pintura de 35 m² a 28,90 e 2 massas a 89 para a Ana Paula");

        expect(textos[0]).toBe("Recebi! Montando seu orçamento...");
        expect(textos[1]).toContain("*Orçamento para Ana Paula*");
        expect(textos[1]).toMatch(/1\. Pintura de parede \(35 m² x R\$\s28,90\): R\$\s1\.011,50/);
        expect(textos[1]).toMatch(/\*Total: R\$\s1\.189,50\*/);
        expect(textos[1]).toContain("Posso gerar o PDF?");
        expect(await db.$count(orcamentos)).toBe(0);

        const { textos: outros, documentos } = await conversar("1");
        const [orcamento] = await db.select().from(orcamentos);
        const [versao] = await db.select().from(orcamentoVersoes);

        expect(outros).toEqual([]);
        expect(documentos).toHaveLength(1);
        expect(documentos[0]).toMatchObject({
            wa_id: WA_JOAO,
            mime: "application/pdf",
            nome_arquivo: "Orçamento 0001.pdf",
        });
        expect(documentos[0]!.legenda).toContain(`/o/${versao!.token}`);
        expect(orcamento).toMatchObject({ status: StatusOrcamento.GERADO, total_centavos: 118950 });
        expect(await buscarConversa()).toMatchObject({ etapa: EtapaConversa.LIVRE, rascunhos: [] });
        expect((await db.select().from(iaUsos)).every(({ orcamento_id }) => orcamento_id === orcamento!.id)).toBe(true);
    });

    it("manda o PDF em A4, ou o de celular quando a empresa escolhe", async () => {
        const { empresa_id } = await buscarEmpresa();
        const gerarDocumento = async (...respostas: unknown[]) => {
            respostasIa.push(...respostas, montarExtracao());
            await conversar("Pintura de 35 m² a 28,90 e 2 massas a 89 para a Ana Paula");

            return (await conversar("1")).documentos[0]!.conteudo.toString();
        };

        expect(await gerarDocumento()).toContain("orc-a4");

        await db.insert(templates).values({ empresa_id, formato_envio: "celular" });

        expect(await gerarDocumento(montarEdicao("novo_orcamento"))).toContain("orc-celular");
    });

    it("espera menos pela resposta curta do que por um pedido", async () => {
        const buscarEspera = async (texto: string) => {
            await receber({ texto });

            const [job] = await filaEntrada.getJobs(["waiting", "delayed"]);
            const espera = job!.opts.delay;

            await processarConversa();

            return espera;
        };

        respostasIa.push(montarExtracao(), montarEdicao("outro"), montarEdicao("outro"));

        expect(await buscarEspera("Pintura e massa para a Ana")).toBe(45_000);
        expect(await buscarEspera("vale por quanto tempo?")).toBe(8_000);
        expect(await buscarEspera(`Agora outro serviço: ${"pintura da sala, ".repeat(8)}`)).toBe(45_000);
        expect(await buscarEspera("sim")).toBe(0);
    });

    it("junta as mensagens seguidas numa resposta só", async () => {
        respostasIa.push(montarExtracao());

        await receber({ texto: "Pintura de 35 m² a 28,90" });
        await receber({ texto: "e 2 massas a 89" });
        await receber({ texto: "Pronto!" });

        const { textos } = await processarConversa();

        expect(textos).toHaveLength(2);
        expect(entradasIa).toHaveLength(1);
        expect(entradasIa[0]).toContain("Pintura de 35 m² a 28,90\ne 2 massas a 89\n");
    });

    it("pergunta o preço e os dados que faltam antes do resumo", async () => {
        respostasIa.push(
            montarExtracao({
                cliente: { nome: null, telefone: null, email: null, documento: null },
                itens: [PINTURA, { ...MASSA, valor_unitario_reais: null }],
                pagamento: null,
            }),
        );

        const { textos } = await conversar("Pintura de 35 m² a 28,90 e duas massas corridas");

        expect(textos[1]).toContain("Falta o preço de:\n2. Massa corrida");
        expect(textos[1]).toContain("o nome do cliente e a forma de pagamento");
        expect((await buscarConversa()).etapa).toBe(EtapaConversa.AGUARDANDO_DADOS);

        // Com dados faltando, confirmar não gera.
        expect((await conversar("1")).textos[0]).toContain("Falta o preço de:");

        respostasIa.push(
            montarEdicao("alterar", [
                { ...ITEM_VAZIO, tipo: "alterar_item", item: 2, valor_unitario_reais: 89 },
                { tipo: "alterar_cliente", nome: "Bia", telefone: "123", email: null, documento: null },
                { ...CONDICOES_VAZIAS, tipo: "alterar_condicoes", pagamento: "Pix" },
            ]),
        );

        const resumo = (await conversar("massa 89, cliente Bia fone 123, pix")).textos[0];

        expect(resumo).toContain("*Orçamento para Bia*");
        expect(resumo).toContain("Deixei de fora do cliente: telefone.");
        expect(await db.$count(orcamentos)).toBe(0);
    });

    it("edita o orçamento gerado e cria outra versão sem gastar cota", async () => {
        await gerarOrcamento();

        respostasIa.push(
            montarEdicao("alterar", [
                { tipo: "remover_item", item: 1 },
                { ...ITEM_VAZIO, tipo: "alterar_item", item: 2, valor_unitario_reais: 500 },
            ]),
        );

        const { textos } = await conversar("tira a pintura e muda a massa para 500");

        expect(textos[0]).not.toContain("Pintura");
        expect(textos[0]).toMatch(/Total: R\$\s1\.000,00/);

        const { documentos } = await conversar("sim");

        expect(documentos[0]!.nome_arquivo).toBe("Orçamento 0001.pdf");
        expect(await db.select().from(orcamentos)).toMatchObject([{ versao_atual: 2, total_centavos: 100000 }]);
    });

    describe("com mais de um orçamento", () => {
        const COPIA = {
            tipo: "copiar_orcamento",
            origem: 1,
            copia: 2,
            titulo_origem: "Com massa",
            titulo_copia: "Sem massa",
        };

        const montarDois = async () => {
            respostasIa.push(montarExtracao());
            await conversar("Pintura de 35 m² a 28,90 e 2 massas a 89 para a Ana Paula");
            respostasIa.push(montarEdicao("alterar", [COPIA, { tipo: "remover_item", orcamento: 2, item: 2 }]));

            return conversar("faz o outro sem a massa");
        };

        it("copia sem perder o original e gera os dois", async () => {
            const { textos } = await montarDois();

            expect(textos[0]).toContain("*2 orçamentos para Ana Paula*");
            expect(textos[0]).toMatch(/\*1\. Com massa: R\$\s1\.189,50\*/);
            expect(textos[0]).toMatch(/\*2\. Sem massa: R\$\s1\.011,50\*/);
            expect(textos[0]!.match(/Pagamento:/g)).toHaveLength(1);
            expect(textos[0]).toContain("os 2 contam no seu plano");
            // A IA recebe o que foi dito antes, dos dois lados.
            expect(entradasIa.at(-1)).toContain("Prestador: Pintura de 35 m²");
            expect(entradasIa.at(-1)).toContain("FechaDin: *Orçamento para Ana Paula*");

            respostasIa.push(montarEdicao("confirmar"));

            const { documentos } = await conversar("Gere os dois orçamentos");
            const gerados = await db.select().from(orcamentos).orderBy(orcamentos.numero);

            expect(documentos.map(({ nome_arquivo }) => nome_arquivo).sort()).toEqual([
                "Orçamento 0001.pdf",
                "Orçamento 0002.pdf",
            ]);
            expect(gerados.map(({ total_centavos }) => total_centavos)).toEqual([118950, 101150]);
            expect(await buscarConversa()).toMatchObject({
                etapa: EtapaConversa.LIVRE,
                rascunhos: [],
                orcamento_ids: gerados.map(({ id }) => id),
            });
        });

        it("gera e manda todos com um 1 só", async () => {
            await montarDois();

            const { documentos, textos } = await conversar("1");

            expect(documentos).toHaveLength(2);
            expect(textos).toEqual([]);
            expect(await db.$count(orcamentos)).toBe(2);
        });

        it("gera só o escolhido e lembra do que ficou", async () => {
            await montarDois();

            const { documentos, textos } = await conversar("só o 2");

            expect(documentos).toHaveLength(1);
            expect(await db.select().from(orcamentos)).toMatchObject([{ total_centavos: 101150 }]);
            expect(textos[0]).toContain("Ainda não gerei:\n- Com massa");
            expect((await conversar("sim")).documentos).toHaveLength(1);
            expect(await db.$count(orcamentos)).toBe(2);
        });

        it("muda um dos já gerados sem criar versão do outro", async () => {
            await montarDois();
            await conversar("sim");
            respostasIa.push(
                montarEdicao("alterar", [
                    { ...CONDICOES_VAZIAS, tipo: "alterar_condicoes", orcamento: 2, validade_dias: 5 },
                ]),
            );

            expect((await conversar("o sem massa vale 5 dias")).textos[0]).toContain("Validade: 5 dias");
            await conversar("1");

            const gerados = await db.select().from(orcamentos).orderBy(orcamentos.numero);

            expect(gerados.map(({ versao_atual }) => versao_atual)).toEqual([1, 2]);
            expect((await buscarConversa()).orcamento_ids).toHaveLength(2);
        });

        it("não gera nenhum quando a cota não dá para todos", async () => {
            const { empresa_id } = await buscarEmpresa();
            const { orcamentos_por_dia, orcamentos_por_mes } = await FuncionalidadeUtil.buscarCondicoes(db, empresa_id);
            const limite = Math.min(orcamentos_por_dia ?? Infinity, orcamentos_por_mes ?? Infinity);

            await montarDois();
            await db.insert(orcamentos).values(
                Array.from({ length: limite - 1 }, (_, i) => ({
                    empresa_id,
                    numero: 100 + i,
                    status: StatusOrcamento.GERADO,
                    versao_atual: 1,
                    total_centavos: 0,
                    valido_ate: new Date(),
                })),
            );

            const { textos, documentos } = await conversar("sim");

            expect(documentos).toEqual([]);
            expect(textos[0]).toContain("cabe só mais 1 orçamento");
            expect(await db.$count(orcamentos)).toBe(limite - 1);
            expect((await conversar("só o 1")).documentos).toHaveLength(1);
        });

        it("junta o trabalho novo ao que ainda não foi gerado", async () => {
            respostasIa.push(montarExtracao());
            await conversar("Pintura de 35 m² a 28,90 e 2 massas a 89 para a Ana Paula");
            respostasIa.push(
                montarEdicao("novo_orcamento"),
                montarExtracao({ cliente: { nome: "Zeca", telefone: null, email: null, documento: null } }),
            );

            const { textos } = await conversar("agora outro pro Zeca");

            expect(textos.at(-1)).toContain("*1. Ana Paula");
            expect(textos.at(-1)).toContain("*2. Zeca");
        });
    });

    it("leva a resposta da pergunta para a IA em vez de gerar", async () => {
        respostasIa.push(montarExtracao({}, { pergunta: "O desconto é em qual? 1. Na pintura 2. No total" }));

        const { textos } = await conversar("Pintura e massa para a Ana Paula com desconto de 50 na pintura ou total");

        expect(textos[1]).toMatch(/2\. No total$/);
        expect((await buscarConversa()).etapa).toBe(EtapaConversa.AGUARDANDO_RESPOSTA);

        respostasIa.push(
            montarEdicao("alterar", [{ ...CONDICOES_VAZIAS, tipo: "alterar_condicoes", desconto_reais: 50 }]),
        );

        const { textos: respostas, documentos } = await conversar("1");

        expect(documentos).toEqual([]);
        expect(entradasIa.at(-1)).toContain("O desconto é em qual?");
        expect(respostas[0]).toMatch(/Desconto: R\$\s50,00/);
        expect((await conversar("1")).documentos).toHaveLength(1);
    });

    it("não repete o resumo quando nada mudou, e o não pergunta o que mudar", async () => {
        respostasIa.push(montarExtracao(), montarEdicao("outro", [], { recado: "Vale por 15 dias." }));
        await conversar("Pintura de 35 m² a 28,90 e 2 massas a 89 para a Ana Paula");

        expect((await conversar("vale por quanto tempo?")).textos).toEqual([
            "Vale por 15 dias.\n\nPosso gerar o PDF? Se quiser mudar algo, é só me falar.",
        ]);
        expect((await conversar("Não")).textos[0]).toContain("O que você quer mudar?");
        expect((await conversar("quero")).documentos).toHaveLength(1);
    });

    it("trata como pergunta o recado que termina em pergunta", async () => {
        await gerarOrcamento();
        respostasIa.push(montarEdicao("outro", [], { recado: "Qual é a taxa das 12 vezes?" }));

        expect((await conversar("põe o valor das parcelas")).textos).toEqual(["Qual é a taxa das 12 vezes?"]);
        expect((await buscarConversa()).etapa).toBe(EtapaConversa.AGUARDANDO_RESPOSTA);
    });

    it("risca o valor cheio no resumo e guarda o desconto do item no orçamento", async () => {
        respostasIa.push(montarExtracao({ itens: [{ ...PINTURA, desconto_reais: 11.5 }, MASSA] }));

        const { textos } = await conversar("Pintura e massa para a Ana Paula, 11,50 de desconto na pintura");
        const resumo = textos[1]!.replaceAll("\u00a0", " ");

        expect(resumo).toContain("~R$ 1.011,50~ *R$ 1.000,00*");
        expect(resumo).toContain("2. Massa corrida (2 un x R$ 89,00): R$ 178,00");
        expect(resumo).toContain("*Total: R$ 1.178,00*");
        expect(resumo).not.toContain("Subtotal");

        await conversar("1");

        const [versao] = await db.select().from(orcamentoVersoes);

        expect(versao!.conteudo.itens.map(({ desconto_centavos }) => desconto_centavos)).toEqual([1150, 0]);
        expect(versao!.conteudo.total_centavos).toBe(117_800);
    });

    it("abre com o recado da IA e descarta o que traz link", async () => {
        respostasIa.push(montarExtracao({}, { recado: "Deixei o desconto só na pintura." }));

        const { textos } = await conversar("Pintura de 35 m² a 28,90 e 2 massas a 89 para a Ana Paula");

        expect(textos[1]).toMatch(/^Deixei o desconto só na pintura\.\n\n\*Orçamento para Ana Paula\*/);

        respostasIa.push(montarEdicao("outro", [], { recado: "Veja em https://golpe.test" }));

        expect((await conversar("e agora?")).textos[0]).not.toContain("golpe");
    });

    it("responde à conversa depois do PDF sem repetir a ajuda", async () => {
        await gerarOrcamento();

        expect((await conversar("ok")).textos).toEqual([
            "Certo! Para mudar algo ou fazer outro orçamento, é só dizer.",
        ]);

        respostasIa.push(montarEdicao("outro", [], { recado: "Por nada, bom trabalho aí." }));

        expect((await conversar("valeu demais")).textos).toEqual(["Por nada, bom trabalho aí."]);
    });

    it("não edita orçamento aprovado", async () => {
        await gerarOrcamento();
        await db.update(orcamentos).set({ status: StatusOrcamento.APROVADO });
        respostasIa.push(montarEdicao("alterar", [{ tipo: "remover_item", item: 1 }]));

        expect((await conversar("tira a pintura")).textos).toEqual([
            "Este orçamento já foi aprovado e não muda mais. Faça um novo.",
        ]);
    });

    it("descarta o rascunho com cancelar", async () => {
        respostasIa.push(montarExtracao());
        await conversar("Pintura de 35 m² a 28,90 para a Ana Paula, por favor");

        expect((await conversar("cancelar")).textos[0]).toContain("descartei");
        expect(await buscarConversa()).toMatchObject({ etapa: EtapaConversa.LIVRE, rascunhos: [] });
        expect((await conversar("1")).textos[0]).toContain("Me conte o serviço");
    });

    it("não processa nem responde duas vezes a mesma mensagem", async () => {
        respostasIa.push(montarExtracao());

        const repetida = { message_id: "repetida", texto: "Pintura de 35 m² a 28,90 para a Ana Paula" };

        await receber(repetida);
        await receber(repetida);

        expect((await processarConversa()).textos).toHaveLength(2);

        await receber(repetida);

        expect((await processarConversa()).textos).toEqual([]);
        expect(entradasIa).toHaveLength(1);
    });

    it("avisa quando a IA cai e tenta de novo com pronto", async () => {
        const { textos } = await conversar("Pintura de 35 m² a 28,90 para a Ana Paula, por favor");

        expect(textos.at(-1)).toContain("Tive um problema");

        await limparPausas();
        respostasIa.push(montarExtracao());

        expect((await conversar("pronto")).textos.at(-1)).toContain("*Orçamento para Ana Paula*");
        expect(entradasIa.at(-1)).toContain("Pintura de 35 m²");
    });

    it("para na cota do plano antes de gastar IA", async () => {
        for (let i = 0; i < 10; i++) {
            await gerarOrcamento(WA_MARIA);
            await db.update(conversas).set({ orcamento_ids: [] });
            limparIaFalsa();

            if ((await buscarConversa(WA_MARIA)).rascunhos.length > 0 || (await db.$count(orcamentos)) <= i) {
                break;
            }
        }

        const { textos } = await conversar("Outro orçamento, agora para o Pedro da padaria", WA_MARIA);

        expect(textos.at(-1)).toContain("do seu plano");
        expect(entradasIa).toEqual([]);
    });

    it("mantém a conversa de cada empresa separada", async () => {
        await gerarOrcamento();

        respostasIa.push(montarExtracao({ cliente: { nome: "Zeca", telefone: null, email: null, documento: null } }));

        const { textos } = await conversar("Pintura de 35 m² a 28,90 para o Zeca", WA_MARIA);

        expect(entradasIa.at(-1)).not.toContain("Ana Paula");
        expect(textos.at(-1)).toContain("Zeca");

        const { documentos } = await conversar("1", WA_MARIA);

        expect(documentos.every(({ wa_id }) => wa_id === WA_MARIA)).toBe(true);
        // O plano dela não tem o link de aprovação.
        expect(documentos[0]!.legenda).not.toContain("/o/");
        expect((await buscarConversa(WA_JOAO)).orcamento_ids).not.toEqual(
            (await buscarConversa(WA_MARIA)).orcamento_ids,
        );
    });

    it("manda o endereço do site ao número estrangeiro e avisa a assinatura parada uma vez por dia", async () => {
        const desconhecido = "351912345678";

        expect((await conversar("oi", desconhecido)).textos[0]).toContain("Crie sua conta");
        expect((await conversar("oi?", desconhecido)).textos).toEqual([]);

        await db.update(assinaturas).set({ status: StatusAssinatura.BLOQUEADA });

        expect((await conversar("oi")).textos[0]).toContain("Regularize");
        expect((await conversar("oi?")).textos).toEqual([]);
        expect(await db.$count(mensagens)).toBe(0);
    });

    it("lê o DOCX e põe a foto no item do layout Catálogo", async () => {
        const { empresa_id } = await buscarEmpresa();
        const docx = zipSync({
            "word/document.xml": strToU8("<w:p><w:t>Porta de madeira R$ 900 &amp; frete</w:t></w:p>"),
            "word/media/image1.jpeg": new Uint8Array(await desenharFoto("#ff8800")),
            "word/media/image2.jpeg": new Uint8Array(await desenharFoto("#ff8800")),
        });

        await db.insert(templates).values({ empresa_id, layout: "catalogo", cor_principal: "#123456" });
        respostasIa.push(montarExtracao(), { imagens: [{ imagem: 1, tipo: "foto", item: 2 }] });
        await receber({
            texto: "Para a Ana Paula",
            midia: {
                tipo: "documento",
                mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                nome_arquivo: "itens.docx",
                conteudo: Buffer.from(docx).toString("base64"),
            },
        });
        await processarConversa();

        expect(entradasIa[0]).toContain("Porta de madeira R$ 900 & frete");
        // As duas fotos são iguais: uma só é guardada.
        expect(await db.$count(midias)).toBe(2);

        await conversar("1");

        const [arquivo] = await db.select().from(orcamentoArquivos);

        expect(arquivo).toMatchObject({ item_posicao: 1 });
        expect(arquivo!.chave).toContain("/orcamentos/imagens/");
        expect(paginasConvertidas.at(-1)).toContain("data:image/jpeg;base64,");
    });

    it("segue sem o arquivo ilegível e diz qual foi", async () => {
        respostasIa.push(montarExtracao());
        await receber({
            texto: "Pintura para a Ana Paula",
            midia: { tipo: "documento", mime: "application/zip", nome_arquivo: "fotos.zip", conteudo: "UEs=" },
        });

        expect((await processarConversa()).textos.at(-1)).toContain("Não consegui ler: fotos.zip.");
    });

    it("recusa corpo que não é JSON e ignora aviso sem mensagem", async () => {
        const enviar = (payload: string) => {
            return app.inject({
                method: "POST",
                url: "/webhooks/whatsapp",
                headers: { "content-type": "application/json" },
                payload,
            });
        };

        expect((await enviar("{")).statusCode).toBe(400);
        expect((await enviar('{"event":"Connected"}')).statusCode).toBe(200);
        expect((await app.inject({ method: "GET", url: "/webhooks/whatsapp" })).statusCode).toBe(403);
    });
});

describe("modelo do PDF pela conversa", () => {
    const AZUL = montarModelo([["cor_principal", "#1f4e8c", "azul"]]);
    const COR_AZUL = { modelo: AZUL.modelo };
    const COR_VERDE = { modelo: montarModelo([["cor_principal", "#2e6b3f", "verde"]]).modelo };

    const buscarTemplate = async () => {
        const { empresa_id } = await buscarEmpresa();
        const [template] = await db.select().from(templates).where(eq(templates.empresa_id, empresa_id));

        return template;
    };

    const mandarLogo = async (texto: string) => {
        const logo = await sharp({
            create: { width: 300, height: 300, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
        })
            .composite([
                {
                    input: { create: { width: 120, height: 120, channels: 4, background: "#c62828" } },
                    left: 90,
                    top: 90,
                },
            ])
            .png()
            .toBuffer();

        await receber({ texto, midia: { tipo: "documento", mime: "image/png", conteudo: logo.toString("base64") } });

        return processarConversa();
    };

    it("propõe logo e cor, salva só depois do 1 e usa no próximo PDF", async () => {
        respostasIa.push(
            montarModelo([
                ["logo", "1"],
                ["cor_principal", "#C62828", "vermelho"],
            ]),
        );

        const { textos } = await mandarLogo("coloca esse logo e muda a cor pra vermelho");

        expect(textos).toHaveLength(1);
        expect(textos[0]).toContain("- Logo: a imagem que você mandou\n- Cor principal: vermelho (#c62828)");
        expect(textos[0]).toContain("Posso deixar seus próximos orçamentos assim?");
        expect(await buscarTemplate()).toBeUndefined();
        expect((await buscarConversa()).etapa).toBe(EtapaConversa.AGUARDANDO_MODELO);

        expect((await conversar("1")).textos[0]).toContain("Pronto, salvei.");

        const template = await buscarTemplate();
        const { hasAlpha } = await sharp(arquivosEnviados.get(template!.logo_chave!)!).metadata();

        expect(template).toMatchObject({ cor_principal: "#c62828" });
        expect(hasAlpha).toBe(true);
        expect(await buscarConversa()).toMatchObject({ etapa: EtapaConversa.LIVRE, pendencia_modelo: null });

        await gerarOrcamento();

        expect(paginasConvertidas.at(-1)).toContain("#c62828");
    });

    it("não muda nada com não e soma o ajuste à proposta", async () => {
        respostasIa.push(AZUL, montarModelo([["layout", "classico"]]));
        await conversar("muda a cor pra azul");

        const { textos } = await conversar("e deixa no modelo clássico");

        expect(entradasIa.at(-1)).toContain('"proposta":{"cor_principal":"#1f4e8c"}');
        expect(textos[0]).toContain("azul (#1f4e8c)");
        expect(textos[0]).toContain("Modelo: Clássico");

        expect((await conversar("não")).textos[0]).toContain("deixei o modelo como estava");
        expect(await buscarTemplate()).toBeUndefined();
        expect(await buscarConversa()).toMatchObject({ etapa: EtapaConversa.LIVRE, pendencia_modelo: null });
    });

    it("aceita a confirmação em texto livre", async () => {
        respostasIa.push(AZUL, montarModelo([], "confirma"));
        await conversar("muda a cor pra azul");

        expect((await conversar("ficou bom, pode aplicar")).textos[0]).toContain("Pronto, salvei.");
        expect(await buscarTemplate()).toMatchObject({ cor_principal: "#1f4e8c" });
    });

    it("volta ao orçamento em montagem, e o 1 seguinte gera", async () => {
        respostasIa.push(montarExtracao());
        await conversar("Pintura de 35 m² a 28,90 e 2 massas a 89 para a Ana Paula");
        respostasIa.push(montarEdicao("outro", [], COR_AZUL));

        expect((await conversar("muda a cor do pdf pra azul")).textos[0]).toContain(
            "Depois eu volto ao seu orçamento.",
        );

        const { textos, documentos } = await conversar("1");

        expect(documentos).toEqual([]);
        expect(textos[0]).toMatch(/^Pronto, salvei\.[^]*\*Orçamento para Ana Paula\*/);
        expect((await conversar("1")).documentos).toHaveLength(1);
    });

    it("oferece refazer o último PDF, sem gastar cota", async () => {
        await gerarOrcamento();
        respostasIa.push(montarEdicao("outro", [], COR_AZUL));
        await conversar("muda a cor pra azul");

        expect((await conversar("1")).textos[0]).toContain("refaça o orçamento Nº 0001");

        const { documentos } = await conversar("1");

        expect(documentos).toHaveLength(1);
        expect(paginasConvertidas.at(-1)).toContain("#1f4e8c");
        expect(await db.select().from(orcamentos)).toMatchObject([{ versao_atual: 2, total_centavos: 118950 }]);
        expect(await buscarConversa()).toMatchObject({ etapa: EtapaConversa.LIVRE, pendencia_modelo: null });
    });

    it("refaz também com a resposta em texto livre", async () => {
        await gerarOrcamento();
        respostasIa.push(montarEdicao("outro", [], COR_AZUL), montarEdicao("confirmar"));
        await conversar("muda a cor pra azul");
        await conversar("1");

        expect((await conversar("pode refazer esse")).documentos).toHaveLength(1);
        expect(await db.select().from(orcamentos)).toMatchObject([{ versao_atual: 2 }]);
    });

    it.each(["Quero", "quero sim, por favor", "Pode", "👍🏻"])("refaz com %s, sem passar pela IA", async (texto) => {
        await gerarOrcamento();
        respostasIa.push(montarEdicao("outro", [], COR_AZUL));
        await conversar("muda a cor pra azul");
        await conversar("sim");

        const chamadas = entradasIa.length;

        expect((await conversar(texto)).documentos).toHaveLength(1);
        expect(entradasIa).toHaveLength(chamadas);
    });

    it("mantém a oferta de refazer quando a resposta não decide, e a apaga na recusa", async () => {
        await gerarOrcamento();
        respostasIa.push(
            montarEdicao("outro", [], COR_AZUL),
            montarEdicao("outro", [], { recado: "O link novo vai junto com o PDF." }),
        );
        await conversar("muda a cor pra azul");
        await conversar("sim");

        expect((await conversar("e o link?")).textos).toEqual(["O link novo vai junto com o PDF."]);
        expect(entradasIa.at(-1)).toContain('"oferta_refazer":1');
        expect((await conversar("quero")).documentos).toHaveLength(1);

        respostasIa.push(
            montarEdicao("outro", [], COR_VERDE),
            montarEdicao("outro", [], { modelo: { proposta: "recusa", mudancas: [] } }),
        );
        await conversar("agora verde");
        await conversar("sim");
        await conversar("esse deixa como está mesmo");

        expect(await buscarConversa()).toMatchObject({ etapa: EtapaConversa.LIVRE, pendencia_modelo: null });
    });

    it("conta para a IA a cor do logo e a anterior", async () => {
        respostasIa.push(montarModelo([["logo", "1"]]), AZUL, montarModelo([], "nada"));
        await mandarLogo("coloca esse logo");
        await conversar("sim");
        await conversar("muda a cor pra azul");
        await conversar("sim");
        await conversar("quero voltar pra cor da logo");

        expect(entradasIa.at(-1)).toContain('"cor_logo":"#c62828"');
        expect(entradasIa.at(-1)).toContain(`"cor_anterior":"${COR_PADRAO_MARCA}"`);
    });

    it("não propõe o que já está no modelo", async () => {
        respostasIa.push(montarModelo([["mostrar", "validade"]]));

        expect((await conversar("mostra a validade")).textos[0]).toContain("Seu modelo já está assim");
        expect((await buscarConversa()).pendencia_modelo).toBeNull();
    });

    it("descarta a proposta quando a imagem do logo já foi apagada", async () => {
        respostasIa.push(montarModelo([["logo", "1"]]));
        await mandarLogo("coloca esse logo");
        arquivosEnviados.clear();

        expect((await conversar("1")).textos[0]).toContain("Não tenho mais a imagem do logo");
        expect(await buscarConversa()).toMatchObject({ etapa: EtapaConversa.LIVRE, pendencia_modelo: null });
    });

    it("não oferece refazer o orçamento aprovado", async () => {
        await gerarOrcamento();
        await db.update(orcamentos).set({ status: StatusOrcamento.APROVADO });
        respostasIa.push(montarEdicao("outro", [], COR_AZUL));
        await conversar("muda a cor pra azul");

        expect((await conversar("1")).textos[0]).not.toContain("refaça");
        expect((await conversar("1")).documentos).toEqual([]);
    });

    it("avisa que deixou o modelo quando a pessoa segue com um orçamento", async () => {
        respostasIa.push(AZUL, montarExtracao());
        await conversar("muda a cor pra azul");

        const { textos } = await conversar("Pintura de 35 m² a 28,90 para a Ana Paula");

        expect(textos.at(-1)).toMatch(/^Certo, deixei o modelo como estava\.[^]*Ana Paula/);
        expect((await conversar("1")).documentos).toHaveLength(1);
        expect(await buscarTemplate()).toBeUndefined();
    });

    it("pede a imagem quando o logo não veio", async () => {
        respostasIa.push(montarModelo([["logo", ""]]), montarModelo([["logo", "1"]]));

        expect((await conversar("quero colocar meu logo")).textos[0]).toContain("Me mande a imagem do logo");

        expect((await mandarLogo("")).textos[0]).toContain("Logo: a imagem que você mandou");
        expect(entradasIa.at(-1)).toContain("Prestador: quero colocar meu logo");
    });

    it("salva até 5 alterações por dia e conta só as confirmadas", async () => {
        for (let i = 0; i < 5; i++) {
            respostasIa.push(AZUL, AZUL);
            await conversar("muda a cor pra azul");
            await conversar("não");
            await conversar("muda a cor pra azul");

            expect((await conversar("1")).textos[0]).toContain("Pronto, salvei.");
        }

        respostasIa.push(montarModelo([["cor_principal", "#000000", "preto"]]));

        expect((await conversar("agora preto")).textos[0]).toContain("Você já mudou o modelo 5 vezes hoje");
        expect((await conversar("1")).textos[0]).not.toContain("salvei");
        expect(await buscarTemplate()).toMatchObject({ cor_principal: "#1f4e8c" });
    });

    it("no plano grátis muda a cor, recusa o layout e não mexe em outra empresa", async () => {
        const mudancas = montarModelo([
            ["cor_principal", "#1f4e8c", "azul"],
            ["layout", "classico"],
        ]);

        respostasIa.push(mudancas);

        const { textos } = await conversar("cor azul e modelo clássico", WA_MARIA);

        expect(textos[0]).toContain("No seu plano dá para mudar");
        expect(textos[0]).not.toContain("Modelo: Clássico");

        await conversar("1", WA_MARIA);

        expect(await db.select().from(templates)).toMatchObject([{ cor_principal: "#1f4e8c", layout: "moderno" }]);
        expect(await buscarTemplate()).toBeUndefined();
    });
});

describe("limpeza de mídias", () => {
    it("apaga o arquivo vencido e mantém o que está no prazo", async () => {
        const foto = (await desenharFoto("#00ff00")).toString("base64");
        const midia = { tipo: "imagem", mime: "image/jpeg", conteudo: foto };

        respostasIa.push(montarExtracao(), { imagens: [] });
        await receber({ texto: "Pintura", midia });
        await processarConversa();

        const [guardada] = await db.select().from(midias);

        expect(guardada).toMatchObject({ status: StatusMidia.PRONTA, mime: "image/jpeg" });

        await MidiaUtil.limpar();
        expect(arquivosEnviados.has(guardada!.chave!)).toBe(true);

        await MidiaUtil.limpar(new Date(Date.now() + 31 * 24 * 60 * 60 * 1000));
        expect(arquivosEnviados.has(guardada!.chave!)).toBe(false);
        expect(await db.$count(midias)).toBe(0);
        expect(await db.$count(mensagens)).toBeGreaterThan(0);

        await MidiaUtil.limpar(new Date(Date.now() + 91 * 24 * 60 * 60 * 1000));
        expect(await db.$count(mensagens)).toBe(0);
    });
});
