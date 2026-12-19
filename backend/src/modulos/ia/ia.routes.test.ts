import { type DadosModeloIa, type ModeloIa, type TarefaIaConfigurada } from "@fechadin/shared";
import { and, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import { auditorias, empresas, iaUsos, orcamentos, type PrecosIa } from "../../db/schema";
import { semearIa } from "../../db/seeds/ia.seed";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as PlanoUtil from "../planos/plano.util";

const PRECOS: PrecosIa = { entrada: 1, saida: 4, cache: 0.1, escrita_cache: 1.25, minuto: 0 };

const MODELO: DadosModeloIa = { provedor: "anthropic", modelo: "claude-teste", ativo: true, precos: PRECOS };

let app: FastifyInstance;
let cabecalhos: Record<string, string>;

const enviar = (method: "GET" | "POST" | "PATCH", caminho: string, payload?: object) => {
    return app.inject({ method, url: `/admin/ia${caminho}`, headers: cabecalhos, payload });
};

const listarModelos = async (): Promise<ModeloIa[]> => (await enviar("GET", "/modelos")).json();

const buscarModelo = async (modelo: string) => (await listarModelos()).find((item) => item.modelo === modelo)!;

const buscarTarefa = async (tarefa: string): Promise<TarefaIaConfigurada> => {
    const tarefas: TarefaIaConfigurada[] = (await enviar("GET", "/tarefas")).json();

    return tarefas.find((item) => item.tarefa === tarefa)!;
};

const montarCadeia = (tarefa: TarefaIaConfigurada) => ({
    modelo_primario_id: tarefa.modelo_primario_id,
    modelo_fallback_1_id: tarefa.modelo_fallback_1_id,
    modelo_fallback_2_id: tarefa.modelo_fallback_2_id,
    maximo_tokens: tarefa.maximo_tokens,
    tempo_limite_ms: tarefa.tempo_limite_ms,
});

const mensagemErro = (resposta: { json: () => { errors: string[] } }) => resposta.json().errors[0];

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearIa();

    cabecalhos = (await criarSessaoAdmin()).cabecalhos;
});

afterAll(async () => {
    await app.close();
});

describe("acesso às telas de IA", () => {
    it("responde 401 sem sessão; o suporte vê os modelos, mas não edita nem vê custos", async () => {
        const semSessao = await app.inject({
            method: "GET",
            url: "/admin/ia/modelos",
            headers: { origin: cabecalhos.origin! },
        });

        expect(semSessao.statusCode).toBe(401);

        cabecalhos = (await criarSessaoAdmin("Suporte")).cabecalhos;

        expect((await enviar("GET", "/modelos")).statusCode).toBe(200);
        expect((await enviar("GET", "/tarefas")).statusCode).toBe(200);
        expect((await enviar("GET", "/cambio")).statusCode).toBe(200);
        expect((await enviar("POST", "/modelos", MODELO)).statusCode).toBe(403);
        expect((await enviar("PATCH", "/cambio", { fator_cambio: 1.1 })).statusCode).toBe(403);
        expect(
            (await enviar("POST", "/tarefas/extracao_orcamento/prompts", { texto: "x".repeat(30) })).statusCode,
        ).toBe(403);
        expect((await enviar("POST", "/custos", { mes: "2026-12" })).statusCode).toBe(403);
    });
});

describe("modelos", () => {
    it("cadastra, recusa duplicado e edita os preços, limpando o cache da configuração", async () => {
        const criado = await enviar("POST", "/modelos", MODELO);

        expect(criado.statusCode).toBe(200);
        expect(criado.json()).toMatchObject({ modelo: "claude-teste", tarefas: [] });
        expect(mensagemErro(await enviar("POST", "/modelos", MODELO))).toContain("já está cadastrado");

        await redis.set("ia:configuracao:extracao_orcamento", "{}");

        const editado = await enviar("PATCH", `/modelos/${criado.json().id}`, {
            ...MODELO,
            precos: { ...PRECOS, entrada: 2.5 },
        });

        expect(editado.json().precos.entrada).toBe(2.5);
        expect(await redis.get("ia:configuracao:extracao_orcamento")).toBeNull();

        const [auditoria] = await db
            .select()
            .from(auditorias)
            .where(and(eq(auditorias.entidade, "ia_modelos"), eq(auditorias.acao, "editar")));

        expect(auditoria?.depois).toMatchObject({ precos: { entrada: 2.5 } });
    });

    it("não deixa uma tarefa sem modelo ativo nem troca o provedor de modelo em uso", async () => {
        const transcricao = await buscarModelo("gpt-transcribe");
        const reserva = await buscarModelo("whisper-1");

        expect(transcricao.tarefas).toEqual(["transcricao"]);

        const desativarReserva = await enviar("PATCH", `/modelos/${reserva.id}`, { ...reserva, ativo: false });

        expect(desativarReserva.statusCode).toBe(200);

        const desativarUltimo = await enviar("PATCH", `/modelos/${transcricao.id}`, { ...transcricao, ativo: false });

        expect(desativarUltimo.statusCode).toBe(422);
        expect(mensagemErro(desativarUltimo)).toContain("Transcrição de áudio");

        const trocarProvedor = await enviar("PATCH", `/modelos/${transcricao.id}`, {
            ...transcricao,
            provedor: "anthropic",
        });

        expect(mensagemErro(trocarProvedor)).toContain("trocar o provedor");
    });
});

describe("tarefas e prompts", () => {
    it("troca a cadeia e valida provedor, ordem e repetição dos modelos", async () => {
        const extracao = await buscarTarefa("extracao_orcamento");
        const sonnet = await buscarModelo("claude-sonnet-5-5");

        const editada = await enviar("PATCH", "/tarefas/extracao_orcamento", {
            ...montarCadeia(extracao),
            modelo_primario_id: sonnet.id,
            modelo_fallback_1_id: extracao.modelo_primario_id,
            modelo_fallback_2_id: null,
            tempo_limite_ms: 90_000,
        });

        expect(editada.statusCode).toBe(200);
        expect(editada.json()).toMatchObject({ modelo_primario_id: sonnet.id, tempo_limite_ms: 90_000 });

        const transcricao = await buscarTarefa("transcricao");
        const comAnthropic = await enviar("PATCH", "/tarefas/transcricao", {
            ...montarCadeia(transcricao),
            modelo_fallback_1_id: sonnet.id,
        });

        expect(mensagemErro(comAnthropic)).toContain("Só a OpenAI");

        const semFallback1 = await enviar("PATCH", "/tarefas/extracao_orcamento", {
            ...montarCadeia(extracao),
            modelo_fallback_1_id: null,
            modelo_fallback_2_id: sonnet.id,
        });

        expect(mensagemErro(semFallback1)).toContain("fallback 1 antes");

        const repetido = await enviar("PATCH", "/tarefas/extracao_orcamento", {
            ...montarCadeia(extracao),
            modelo_fallback_1_id: extracao.modelo_primario_id,
        });

        expect(mensagemErro(repetido)).toContain("uma vez só");
    });

    it("cria versão sem pôr em uso, ativa e recusa texto repetido", async () => {
        const antes = (await enviar("GET", "/tarefas/edicao_orcamento/prompts")).json();
        const ultima = antes[0];
        const texto = "Instruções novas para editar o orçamento, sem mudar o que não foi pedido.";

        const criada = await enviar("POST", "/tarefas/edicao_orcamento/prompts", { texto });

        expect(criada.json()[0]).toMatchObject({ versao: ultima.versao + 1, ativo: false, texto });
        expect(mensagemErro(await enviar("POST", "/tarefas/edicao_orcamento/prompts", { texto }))).toContain(
            "igual ao da versão",
        );

        const ativada = await enviar("POST", `/tarefas/edicao_orcamento/prompts/${ultima.versao + 1}/ativar`);

        expect(ativada.json()[0].ativo).toBe(true);
        expect((await buscarTarefa("edicao_orcamento")).prompt_versao).toBe(ultima.versao + 1);
        expect((await enviar("POST", "/tarefas/edicao_orcamento/prompts/999/ativar")).statusCode).toBe(404);
        expect((await enviar("GET", "/tarefas/inexistente/prompts")).statusCode).toBe(422);
    });
});

describe("câmbio", () => {
    it("mostra o fator padrão e grava o novo com 4 casas", async () => {
        expect((await enviar("GET", "/cambio")).json()).toEqual({ fator_cambio: 1.07, cotacoes: [] });

        const editado = await enviar("PATCH", "/cambio", { fator_cambio: 1.123456 });

        expect(editado.json().fator_cambio).toBe(1.1235);
        expect((await enviar("PATCH", "/cambio", { fator_cambio: 3 })).statusCode).toBe(422);
    });
});

describe("custos", () => {
    it("soma o mês por dia, tarefa, modelo e empresa, com a taxa de fallback e a margem", async () => {
        await semearFuncionalidades();
        await semearPlanos();

        const planos = await PlanoUtil.listarPublicos();
        const planoPago = planos.find((plano) => plano.preco_centavos > 0)!;

        await cadastrarEmpresa({ plano_id: planoPago.id });

        const [empresa] = await db.select({ id: empresas.id }).from(empresas);
        const uso = {
            empresa_id: empresa!.id,
            tarefa: "extracao_orcamento" as const,
            provedor: "anthropic" as const,
            modelo: "claude-haiku-5-5",
            prompt_versao: 1,
            tentativa: 1,
            status: "sucesso" as const,
            tokens_entrada: 1000,
            tokens_saida: 100,
            tokens_cache: 0,
            tokens_escrita_cache: 0,
            segundos_audio: 0,
            preco_snapshot: PRECOS,
            custo_usd: 0.01,
            cotacao_usd_brl: 5,
            cotacao_dia: "2026-12-01",
            fator_cambio: 1,
            custo_brl: 0.05,
            latencia_ms: 1000,
        };

        const [orcamento] = await db
            .insert(orcamentos)
            .values({
                empresa_id: empresa!.id,
                numero: 1,
                status: "gerado",
                versao_atual: 1,
                total_centavos: 10000,
                valido_ate: new Date("2026-12-31T12:00:00-03:00"),
            })
            .returning({ id: orcamentos.id });

        await db.insert(iaUsos).values([
            { ...uso, orcamento_id: orcamento!.id, criado_em: new Date("2026-12-02T12:00:00-03:00") },
            {
                ...uso,
                orcamento_id: orcamento!.id,
                status: "erro",
                custo_usd: 0,
                custo_brl: 0,
                criado_em: new Date("2026-12-02T13:00:00-03:00"),
            },
            {
                ...uso,
                provedor: "openai",
                modelo: "gpt-6-luna",
                tentativa: 2,
                status: "sucesso_fallback",
                latencia_ms: 3000,
                criado_em: new Date("2026-12-02T13:00:01-03:00"),
            },
            { ...uso, custo_brl: null, criado_em: new Date("2026-12-03T00:30:00-03:00") },
            { ...uso, criado_em: new Date("2026-11-30T23:59:00-03:00") },
        ]);

        const resposta = await app.inject({
            method: "POST",
            url: "/admin/ia/custos",
            headers: cabecalhos,
            payload: { mes: "2026-12" },
        });
        const relatorio = resposta.json();

        expect(relatorio.totais).toMatchObject({ tentativas: 4, erros: 1, sem_cotacao: 1, orcamentos: 1 });
        expect(relatorio.totais.custo_usd).toBeCloseTo(0.03);
        expect(relatorio.totais.custo_brl).toBeCloseTo(0.1);
        expect(relatorio.por_dia.slice(0, 3)).toEqual([
            { dia: "2026-12-01", custo_usd: 0, custo_brl: 0 },
            { dia: "2026-12-02", custo_usd: 0.02, custo_brl: 0.1 },
            { dia: "2026-12-03", custo_usd: 0.01, custo_brl: 0 },
        ]);
        expect(relatorio.por_tarefa[0]).toMatchObject({ tarefa: "extracao_orcamento", taxa_fallback: 33.3 });
        expect(relatorio.por_modelo.find((modelo: { modelo: string }) => modelo.modelo === "gpt-6-luna")).toMatchObject(
            {
                tentativas: 1,
                latencia_media_ms: 3000,
            },
        );
        expect(relatorio.por_empresa[0]).toMatchObject({
            empresa_id: empresa!.id,
            plano: planoPago.nome,
            mensalidade_centavos: planoPago.preco_centavos,
        });
        expect(relatorio.por_empresa[0].margem_brl).toBeCloseTo(planoPago.preco_centavos / 100 - 0.1);
        expect(relatorio.por_orcamento).toHaveLength(1);
        expect(relatorio.por_orcamento[0]).toMatchObject({
            orcamento_id: orcamento!.id,
            numero: 1,
            empresa_id: empresa!.id,
            tentativas: 2,
            fallbacks: 0,
            ptax: 5,
            ptax_dia: "2026-12-01",
        });
        expect(relatorio.por_orcamento[0].custo_usd).toBeCloseTo(0.01);
        expect(relatorio.por_orcamento[0].custo_brl).toBeCloseTo(0.05);
    });
});
