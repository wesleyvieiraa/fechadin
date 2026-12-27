import { EtapaConfiguracao, StatusAssinatura } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import {
    assinaturas,
    consentimentos,
    conversas,
    empresaConfiguracoes,
    empresas,
    mensagens,
    templates,
    usuarios,
} from "../../db/schema";
import { semearIa } from "../../db/seeds/ia.seed";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { filaEntrada } from "../../filas/filas";
import { entradasIa, limparIaFalsa, respostasIa } from "../../integracoes/ia/ia.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import { processarConversa } from "../../utils/testes/processar-conversa";
import * as PlanoUtil from "../planos/plano.util";

const WA_NOVO = "5542999995678";
const EMAIL = "bia@pinturas.test";

const PEDIDO = "Pintura de 35 m² a 28,90 para a Ana Paula";
const SEM_MODELO = { proposta: "nada", mudancas: [] };
const EXTRACAO = {
    tem_pedido: true,
    orcamentos: [
        {
            titulo: null,
            cliente: { nome: "Ana Paula", telefone: null, email: null, documento: null },
            itens: [
                {
                    descricao: "Pintura",
                    quantidade: 35,
                    unidade: "m²",
                    valor_unitario_reais: 28.9,
                    desconto_reais: null,
                    desconto_percentual: null,
                    valor_com_desconto_reais: null,
                },
            ],
            pagamento: "Pix",
            validade_dias: 15,
            observacoes: null,
            desconto_reais: null,
            desconto_percentual: null,
            parcelas: null,
            acrescimo_percentual: null,
        },
    ],
    modelo: SEM_MODELO,
    recado: null,
    pergunta: null,
};

let app: FastifyInstance;
let contador = 0;

const receber = (dados: object, waId = WA_NOVO) => {
    contador += 1;

    return app.inject({
        method: "POST",
        url: "/webhooks/whatsapp",
        payload: { message_id: `cadastro-${contador}`, wa_id: waId, ...dados },
    });
};

const conversar = async (texto: string, waId = WA_NOVO): Promise<string> => {
    await receber({ texto }, waId);

    return (await processarConversa()).textos.join("\n---\n");
};

const conversarTudo = async (...textos: string[]): Promise<string> => {
    let resposta = "";

    for (const texto of textos) {
        resposta = await conversar(texto);
    }

    return resposta;
};

const criarConta = () => conversarTudo("oi", "Bia Pinturas", "5", EMAIL, "2", "1");

const buscarEmpresa = async () => {
    const [empresa] = await db.select().from(empresas).where(eq(empresas.wa_id, WA_NOVO));

    return empresa;
};

const buscarConfiguracao = async () => {
    const [conversa] = await db.select().from(conversas);

    return conversa!.configuracao;
};

const chamar = (method: "GET" | "POST" | "PATCH", url: string, payload?: object, cookie = "") => {
    return app.inject({ method, url: `/web${url}`, headers: { origin: env.APP_URL, cookie }, payload });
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
});

afterAll(() => app.close());

describe("cadastro pelo WhatsApp", () => {
    it("cria a conta com plano, aceite e senha provisória", async () => {
        const [, essencial] = await PlanoUtil.listarPublicos();

        expect(await conversar("oi")).toContain("Qual nome vai no topo");
        expect(await conversar("Bia Pinturas")).toContain("*5.* Pintura");
        expect(await conversar("5")).toContain("Qual é o seu e-mail?");
        expect(await conversar(EMAIL.toUpperCase())).toContain(`*2. ${essencial!.nome}*`);

        const resumo = await conversar("2");

        expect(resumo).toContain(`Nome: Bia Pinturas\nRamo: Pintura\nE-mail: ${EMAIL}\nPlano: ${essencial!.nome}`);
        expect(resumo).toContain("/termos/");
        expect(resumo).toContain("/dpa/");
        expect(await buscarEmpresa()).toBeUndefined();

        const criada = await conversar("1");
        const senha = /Senha provisória: (\S+)/.exec(criada)![1]!;
        const [usuario] = await db.select().from(usuarios);
        const [assinatura] = await db.select().from(assinaturas);
        const aceites = await db.select().from(consentimentos);

        expect(criada).toContain("Me mande a imagem do seu logo");
        expect(await buscarEmpresa()).toMatchObject({ nome: "Bia Pinturas", ramo: "pintura" });
        expect(usuario).toMatchObject({ email: EMAIL, senha_provisoria: true });
        expect(assinatura!.status).toBe(StatusAssinatura.EM_TESTE);
        expect(aceites).toHaveLength(4);
        expect(aceites.every(({ ip, message_id }) => ip === null && message_id === `cadastro-${contador}`)).toBe(true);
        // A senha não fica gravada na conversa.
        expect(await db.$count(mensagens)).toBe(0);

        const login = await chamar("POST", "/login", { email: EMAIL, senha });
        const cookie = login.headers["set-cookie"]!.toString().split(";")[0]!;

        expect(login.json().senha_provisoria).toBe(true);
        expect((await chamar("POST", "/empresa/encerrar-assistente", {}, cookie)).statusCode).toBe(403);
        expect((await chamar("POST", "/sessao/senha", { senha: "curta" }, cookie)).statusCode).toBe(422);
        expect((await chamar("POST", "/sessao/senha", { senha }, cookie)).statusCode).toBe(422);

        const troca = await chamar("POST", "/sessao/senha", { senha: "minha-senha-nova" }, cookie);
        const cookieNovo = troca.headers["set-cookie"]!.toString().split(";")[0]!;

        expect(troca.json().senha_provisoria).toBe(false);
        expect((await chamar("GET", "/sessao", undefined, cookie)).statusCode).toBe(401);
        expect((await chamar("POST", "/empresa/encerrar-assistente", {}, cookieNovo)).statusCode).toBe(200);
        expect((await chamar("POST", "/sessao/senha", { senha: "outra-senha-1" }, cookieNovo)).statusCode).toBe(422);
        expect((await chamar("POST", "/login", { email: EMAIL, senha })).statusCode).toBe(401);
    });

    it("aceita ramo escrito e volta ao começo para corrigir", async () => {
        const resumo = await conversarTudo("oi", "Bia", "Estética automotiva", EMAIL, "1");

        expect(resumo).toContain("Ramo: Estética automotiva");
        expect(await conversar("2")).toContain("Qual nome vai no topo");
        expect(await conversarTudo("Bia Festas", "12")).toContain("Escreva em poucas palavras");
        expect(await conversarTudo("Decoração", EMAIL, "1")).toContain("Nome: Bia Festas\nRamo: Decoração");
    });

    it("recusa e-mail inválido ou com conta e não cria sem o aceite", async () => {
        const [gratis] = await PlanoUtil.listarPublicos();

        await cadastrarEmpresa({ plano_id: gratis!.id });
        await conversarTudo("oi", "Bia", "5");

        expect(await conversar("não tenho")).toContain("Informe um e-mail válido.");
        expect(await conversar("joao@empresa.test")).toContain("já tem conta");
        expect(await conversarTudo(EMAIL, "9")).toContain("Não achei esse plano.");
        expect(await conversarTudo("1", "talvez")).toContain("Preciso do seu aceite");
        expect(await buscarEmpresa()).toBeUndefined();
    });

    it("para de responder a quem não acerta e volta com uma resposta válida", async () => {
        await conversarTudo("oi", "Bia", "5", "a", "b", "c", "d");

        expect(await conversar("e")).toContain("/cadastro/");
        expect(await conversar("f")).toBe("");
        expect(await conversar(EMAIL)).toContain("Qual plano");
    });

    it("cancela, apaga o andamento e não guarda dado legível no Redis", async () => {
        await conversarTudo("oi", "Bia Pinturas", "5", EMAIL);

        const chaves = (await redis.keys("cadastro_whatsapp:*")).filter((chave) => !chave.includes("mensagem"));

        expect(chaves).toHaveLength(1);
        expect(chaves[0]).not.toContain(WA_NOVO);
        expect(await redis.get(chaves[0]!)).not.toContain("Bia");

        await receber({ texto: "segredo" });
        expect(JSON.stringify((await filaEntrada.getJobs(["waiting"]))[0]!.data)).not.toContain("segredo");
        await processarConversa();

        expect(await conversar("cancelar")).toContain("apaguei");
        expect(await conversar("oi")).toContain("Aqui é o FechaDin");
    });

    it("não repete o cadastro com a mensagem entregue de novo", async () => {
        await criarConta();

        await app.inject({
            method: "POST",
            url: "/webhooks/whatsapp",
            payload: { message_id: `cadastro-${contador}`, wa_id: WA_NOVO, texto: "1" },
        });

        expect((await processarConversa()).textos).toEqual([]);
        expect(await db.$count(empresas)).toBe(1);
    });
});

describe("configuração inicial na conversa", () => {
    it("guarda logo, cor, contato e condições sem usar a IA", async () => {
        await criarConta();

        const logo = await sharp({ create: { width: 400, height: 300, channels: 3, background: "#ffffff" } })
            .composite([
                {
                    input: { create: { width: 200, height: 150, channels: 3, background: "#1f4e8c" } },
                    left: 100,
                    top: 75,
                },
            ])
            .png()
            .toBuffer();

        await receber({ texto: "", midia: { tipo: "imagem", mime: "image/png", conteudo: logo.toString("base64") } });

        expect((await processarConversa()).textos.join()).toMatch(/Logo guardado[^]*no seu logo, posso usar essa\?/);
        expect(await conversar("1")).toContain("CPF ou CNPJ");
        expect(await conversar("111.111.111-11")).toContain("Confira o CPF ou CNPJ.");
        expect(await conversar("529.982.247-25")).toContain("Qual telefone");
        expect(await conversar("1")).toContain(`usar ${EMAIL}`);
        expect(await conversar("1")).toContain("Qual é o seu endereço?");
        expect(await conversar("ponta grossa - pr")).toContain("Cidade: Ponta Grossa - PR.");
        expect(await conversar("2")).toContain("Pagamento: 50% de sinal e 50% na entrega.");
        expect(await conversar("15")).toContain("Validade: 15 dias.");
        expect(await conversar("obs: material por conta do cliente")).toContain("Tudo pronto!");

        const empresa = await buscarEmpresa();
        const [modelo] = await db.select().from(templates);
        const [condicoes] = await db.select().from(empresaConfiguracoes);

        expect(empresa).toMatchObject({
            documento: "52998224725",
            telefone: "42999995678",
            email: EMAIL,
            cidade: "Ponta Grossa",
            uf: "PR",
        });
        expect(empresa!.assistente_encerrado_em).not.toBeNull();
        expect(modelo!.logo_chave).toBeTruthy();
        expect(modelo!.cor_principal).toMatch(/^#[0-9a-f]{6}$/);
        expect(condicoes).toMatchObject({
            pagamento_padrao: "50% de sinal e 50% na entrega",
            validade_padrao_dias: 15,
            observacoes_padrao: "material por conta do cliente",
        });
        expect(await buscarConfiguracao()).toBeNull();
        expect(entradasIa).toEqual([]);
    });

    it("monta o orçamento no meio da configuração e lembra dela com o PDF", async () => {
        await criarConta();
        respostasIa.push(EXTRACAO);

        expect(await conversar(PEDIDO)).toContain("*Orçamento para Ana Paula*");

        await receber({ texto: "1" });

        const { textos, documentos } = await processarConversa();

        expect(documentos).toHaveLength(1);
        expect(textos.join()).toContain("Me mande a imagem do seu logo");
        expect((await buscarConfiguracao())!.etapa).toBe(EtapaConfiguracao.LOGO);
        expect(await conversar("pular")).toContain("Qual é a cor da sua marca?");
    });

    it("pula as condições que dependem do que foi pulado e para quando a pessoa pede", async () => {
        await criarConta();
        await conversarTudo("pular", "azul", "pular", "pular", "pular", "pular", "1");

        expect(await conversar("pular")).toMatch(/não guardei a forma de pagamento[^]*Tudo pronto!/);
        expect(await db.$count(empresaConfiguracoes)).toBe(0);
        expect((await db.select().from(templates))[0]!.cor_principal).toBe("#1f4e8c");
    });

    it("começa para quem se cadastrou no site e encerra com parar", async () => {
        const [gratis] = await PlanoUtil.listarPublicos();

        await cadastrarEmpresa({ plano_id: gratis!.id, whatsapp: "42999995678" });
        respostasIa.push({ tem_pedido: false, orcamentos: [], modelo: SEM_MODELO, recado: null, pergunta: null });

        expect(await conversar("oi")).toMatch(/Me conte o serviço[^]*Me mande a imagem do seu logo/);
        expect(await conversar("parar")).toContain("paro por aqui");
        expect((await buscarEmpresa())!.assistente_encerrado_em).not.toBeNull();
        expect(await buscarConfiguracao()).toBeNull();
    });
});
