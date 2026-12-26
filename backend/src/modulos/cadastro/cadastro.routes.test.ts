import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import { assinaturas, configuracoes, consentimentos, empresaAtribuicoes, empresas, usuarios } from "../../db/schema";
import { conversoesEnviadas } from "../../integracoes/anuncios/anuncios.falso";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { montarCadastro } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import { processarFilaSaida } from "../../utils/testes/processar-fila-saida";
import * as PlanoUtil from "../planos/plano.util";

let app: FastifyInstance;
let planoGratisId: string;
let planoPagoId: string;

const enviar = (url: string, dados: object, origin = env.LANDING_URL) => {
    return app.inject({ method: "POST", url, headers: { origin }, payload: dados });
};

const pedirCodigo = async (dados: object) => {
    const resposta = await enviar("/web/cadastro/codigo", dados);
    const { mensagens } = await processarFilaSaida();
    const [mensagem] = mensagens;

    return { resposta, codigo: mensagem?.parametros[0] ?? "", mensagem };
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();

    const planos = await PlanoUtil.listarPublicos();

    planoGratisId = planos[0]!.id;
    planoPagoId = planos[1]!.id;
});

afterAll(() => app.close());

describe("GET /web/cadastro/opcoes", () => {
    it("devolve os planos ativos e os dias de teste configurados", async () => {
        await db.insert(configuracoes).values({ dias_teste: 10 });
        await db.transaction((transacao) => PlanoUtil.definirArquivado(transacao, planoPagoId, true));

        const resposta = await app.inject({ url: "/web/cadastro/opcoes" });

        expect(resposta.json().dias_teste).toBe(10);
        expect(resposta.json().planos.map((plano: { nome: string }) => plano.nome)).toEqual(["Grátis", "Profissional"]);
    });
});

describe("cadastro", () => {
    it("cria a conta em teste de 7 dias, registra os aceites e abre a sessão", async () => {
        const dados = montarCadastro({
            plano_id: planoPagoId,
            email: "JOAO@empresa.test",
            whatsapp: "(42) 99999-1234",
            origem: { utm_source: "google" },
        });
        const { resposta: respostaCodigo, codigo, mensagem } = await pedirCodigo(dados);

        expect(respostaCodigo.statusCode).toBe(200);
        expect(respostaCodigo.json()).toEqual({ aguardar_segundos: 120 });
        expect(mensagem?.wa_id).toBe("5542999991234");

        const resposta = await enviar("/web/cadastro", { ...dados, codigo });

        expect(resposta.statusCode).toBe(204);

        const [empresa] = await db.select().from(empresas);
        const [usuario] = await db.select().from(usuarios);
        const [assinatura] = await db.select().from(assinaturas);
        const aceites = await db.select().from(consentimentos);

        expect(empresa).toMatchObject({ wa_id: "5542999991234", origem: { utm_source: "google" } });
        expect(usuario).toMatchObject({ email: "joao@empresa.test", papel: "dono" });
        expect(usuario!.senha_hash).toMatch(/^\$argon2id\$/);
        expect(aceites.map((aceite) => aceite.tipo).sort()).toEqual(["cookies", "dpa", "privacidade", "termos"]);
        expect(assinatura!.status).toBe("em_teste");

        const diasRestantes = (assinatura!.teste_termina_em!.getTime() - Date.now()) / 86_400_000;

        expect(diasRestantes).toBeGreaterThanOrEqual(7);
        expect(diasRestantes).toBeLessThan(8);

        const sessao = await app.inject({
            url: "/web/sessao",
            cookies: { fechadin_sessao: resposta.cookies[0]!.value },
        });

        expect(sessao.json()).toMatchObject({ email: "joao@empresa.test", plano_nome: "Essencial" });
    });

    it("com consentimento de anúncios, guarda a visita e envia a conversão de cadastro", async () => {
        const dados = montarCadastro({
            plano_id: planoGratisId,
            atribuicao: {
                consentimento_anuncios: true,
                evento_id: "0193f0c2-6f0a-7000-8000-0000000000bb",
                gclid: "clique-google",
            },
        });
        const { codigo } = await pedirCodigo(dados);

        conversoesEnviadas.length = 0;
        expect((await enviar("/web/cadastro", { ...dados, codigo })).statusCode).toBe(204);
        await processarFilaSaida();

        const [atribuicao] = await db.select().from(empresaAtribuicoes);

        expect(atribuicao).toMatchObject({ gclid: "clique-google", evento_cadastro_id: dados.atribuicao.evento_id });
        expect(conversoesEnviadas.map((conversao) => conversao.plataforma).sort()).toEqual(["google_ads", "meta"]);
    });

    it("ativa o plano gratuito sem prazo de teste", async () => {
        const dados = montarCadastro({ plano_id: planoGratisId });
        const { codigo } = await pedirCodigo(dados);

        expect((await enviar("/web/cadastro", { ...dados, codigo })).statusCode).toBe(204);
        expect((await db.select().from(assinaturas))[0]).toMatchObject({ status: "ativa", teste_termina_em: null });
    });

    it("recusa código errado e bloqueia o certo depois de 5 erros", async () => {
        const dados = montarCadastro({ plano_id: planoGratisId });
        const { codigo } = await pedirCodigo(dados);
        const codigoErrado = codigo === "111111" ? "222222" : "111111";

        for (let i = 0; i < 5; i++) {
            expect((await enviar("/web/cadastro", { ...dados, codigo: codigoErrado })).statusCode).toBe(422);
        }

        expect((await enviar("/web/cadastro", { ...dados, codigo })).statusCode).toBe(422);
        expect(await db.select().from(empresas)).toHaveLength(0);
    });

    it("não aceita o código de um número para cadastrar outro", async () => {
        const dados = montarCadastro({ plano_id: planoGratisId });
        const { codigo } = await pedirCodigo(dados);

        expect((await enviar("/web/cadastro", { ...dados, whatsapp: "42988887777", codigo })).statusCode).toBe(422);
    });

    it("recusa e-mail ou WhatsApp que já tem conta, sem enviar código", async () => {
        const dados = montarCadastro({ plano_id: planoGratisId });
        const { codigo } = await pedirCodigo(dados);

        await enviar("/web/cadastro", { ...dados, codigo });

        const mesmoEmail = await pedirCodigo({ ...dados, email: "Joao@Empresa.test", whatsapp: "42988887777" });
        const mesmoWhatsapp = await pedirCodigo({ ...dados, email: "outro@empresa.test" });

        expect(mesmoEmail.resposta.json().errors[0]).toContain("e-mail já tem conta");
        expect(mesmoWhatsapp.resposta.json().errors[0]).toContain("WhatsApp já tem conta");
        expect([mesmoEmail.mensagem, mesmoWhatsapp.mensagem]).toEqual([undefined, undefined]);
    });

    it("exige os campos, o aceite e um WhatsApp válido", async () => {
        const dados = montarCadastro({ plano_id: planoGratisId });
        const resposta = await enviar("/web/cadastro/codigo", {
            ...dados,
            nome: " ",
            whatsapp: "999991234",
            senha: "curta",
            aceite_termos: false,
        });

        expect(resposta.statusCode).toBe(422);
        expect(resposta.json().errors).toHaveLength(4);
    });

    it("grava o ramo escrito com a opção outro e o exige junto com os demais campos", async () => {
        const dados = montarCadastro({ plano_id: planoGratisId, ramo: "outro" });
        const semRamo = await enviar("/web/cadastro/codigo", { ...dados, senha: "curta" });

        expect(semRamo.statusCode).toBe(422);
        expect(semRamo.json().errors).toHaveLength(2);

        const completos = { ...dados, ramo_outro: "Toldos" };
        const { codigo } = await pedirCodigo(completos);

        expect((await enviar("/web/cadastro", { ...completos, codigo })).statusCode).toBe(204);
        expect((await db.select().from(empresas))[0]).toMatchObject({ ramo: "outro", ramo_outro: "Toldos" });
    });

    it("segura o reenvio para o mesmo número, mesmo com outros dados", async () => {
        const dados = montarCadastro({ plano_id: planoGratisId });

        await pedirCodigo(dados);

        const { resposta, mensagem } = await pedirCodigo({ ...dados, email: "outro@empresa.test" });

        expect(resposta.statusCode).toBe(429);
        expect(resposta.json().aguardar_segundos).toBeGreaterThan(110);
        expect(mensagem).toBeUndefined();
    });

    it("limita os códigos por número, mesmo respeitando a espera", async () => {
        const dados = montarCadastro({ plano_id: planoGratisId });

        const liberarEspera = async () => redis.del(await redis.keys("codigo_verificacao:cadastro:*:reenvio"));

        for (let i = 0; i < 5; i++) {
            expect((await pedirCodigo(dados)).resposta.statusCode).toBe(200);
            await liberarEspera();
        }

        const { resposta } = await pedirCodigo(dados);

        expect(resposta.statusCode).toBe(429);
        expect(resposta.json()).not.toHaveProperty("aguardar_segundos");
    });

    it("só aceita a origem da landing", async () => {
        const dados = montarCadastro({ plano_id: planoGratisId });

        expect((await enviar("/web/cadastro/codigo", dados, env.APP_URL)).statusCode).toBe(403);
    });
});
