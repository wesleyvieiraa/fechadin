import { EtapaConversa, StatusAssinatura, StatusMidia, StatusOrcamento } from "@fechadin/shared";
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
import { arquivosEnviados } from "../../integracoes/armazenamento/armazenamento.falso";
import { entradasIa, limparIaFalsa, respostasIa } from "../../integracoes/ia/ia.falso";
import { paginasConvertidas } from "../../integracoes/pdf/pdf.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import { processarConversa } from "../../utils/testes/processar-conversa";
import * as MidiaUtil from "../midias/midia.util";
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
const ITEM_VAZIO = { descricao: null, quantidade: null, unidade: null, valor_unitario_reais: null };
const PINTURA = { descricao: "Pintura de parede", quantidade: 35, unidade: "m²", valor_unitario_reais: 28.9 };
const MASSA = { descricao: "Massa corrida", quantidade: 2, unidade: "un", valor_unitario_reais: 89 };

const montarExtracao = (dados: object = {}) => ({
    tem_pedido: true,
    cliente: { nome: "Ana Paula", telefone: null, email: null, documento: null },
    itens: [PINTURA, MASSA],
    ...CONDICOES_VAZIAS,
    pagamento: "50% de sinal",
    validade_dias: 15,
    ...dados,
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
        expect(textos[1]).toContain("Responda *1* para gerar");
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
        expect(await buscarConversa()).toMatchObject({ etapa: EtapaConversa.LIVRE, rascunho: null });
        expect((await db.select().from(iaUsos)).every(({ orcamento_id }) => orcamento_id === orcamento!.id)).toBe(true);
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

        respostasIa.push({
            intencao: "alterar",
            operacoes: [
                { ...ITEM_VAZIO, tipo: "alterar_item", item: 2, valor_unitario_reais: 89 },
                { tipo: "alterar_cliente", nome: "Bia", telefone: "123", email: null, documento: null },
                { ...CONDICOES_VAZIAS, tipo: "alterar_condicoes", pagamento: "Pix" },
            ],
        });

        const resumo = (await conversar("massa 89, cliente Bia fone 123, pix")).textos[0];

        expect(resumo).toContain("*Orçamento para Bia*");
        expect(resumo).toContain("Deixei de fora do cliente: telefone.");
        expect(await db.$count(orcamentos)).toBe(0);
    });

    it("edita o orçamento gerado e cria outra versão sem gastar cota", async () => {
        await gerarOrcamento();

        respostasIa.push({
            intencao: "alterar",
            operacoes: [
                { tipo: "remover_item", item: 1 },
                { ...ITEM_VAZIO, tipo: "alterar_item", item: 2, valor_unitario_reais: 500 },
            ],
        });

        const { textos } = await conversar("tira a pintura e muda a massa para 500");

        expect(textos[0]).not.toContain("Pintura");
        expect(textos[0]).toMatch(/Total: R\$\s1\.000,00/);

        const { documentos } = await conversar("sim");

        expect(documentos[0]!.nome_arquivo).toBe("Orçamento 0001.pdf");
        expect(await db.select().from(orcamentos)).toMatchObject([{ versao_atual: 2, total_centavos: 100000 }]);
    });

    it("não edita orçamento aprovado", async () => {
        await gerarOrcamento();
        await db.update(orcamentos).set({ status: StatusOrcamento.APROVADO });
        respostasIa.push({ intencao: "alterar", operacoes: [{ tipo: "remover_item", item: 1 }] });

        expect((await conversar("tira a pintura")).textos).toEqual([
            "Este orçamento já foi aprovado e não muda mais. Faça um novo.",
        ]);
    });

    it("descarta o rascunho com cancelar", async () => {
        respostasIa.push(montarExtracao());
        await conversar("Pintura de 35 m² a 28,90 para a Ana Paula, por favor");

        expect((await conversar("cancelar")).textos[0]).toContain("descartei");
        expect(await buscarConversa()).toMatchObject({ etapa: EtapaConversa.LIVRE, rascunho: null });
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
            await db.update(conversas).set({ orcamento_id: null });
            limparIaFalsa();

            if ((await buscarConversa(WA_MARIA)).rascunho || (await db.$count(orcamentos)) <= i) {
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
        expect((await buscarConversa(WA_JOAO)).orcamento_id).not.toBe((await buscarConversa(WA_MARIA)).orcamento_id);
    });

    it("convida o número desconhecido e avisa a assinatura parada uma vez por dia", async () => {
        const desconhecido = "5511977776666";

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
