import {
    AcaoAuditoria,
    EntidadeAuditoria,
    type ListaFalhas,
    type ListaWebhooks,
    type ResumoFila,
} from "@fechadin/shared";
import { type Queue, Worker } from "bullmq";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import { auditorias, eventosWebhook } from "../../db/schema";
import { filaPagamentos, filaPdf } from "../../filas/filas";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import { JOB_PROCESSAR_PAGAMENTO, montarIdJobPagamento } from "../assinaturas/assinaturas.jobs";
import { CAMINHO_BULL_BOARD } from "./bull-board.routes";

const FILTROS_FALHAS = { busca: "", page: 1, rows: 15, direcao: "desc", fila: "todas", ordenar_por: "falhou_em" };
const FILTROS_WEBHOOKS = {
    busca: "",
    page: 1,
    rows: 15,
    direcao: "desc",
    situacao: "todos",
    ordenar_por: "recebido_em",
};
const EMPRESA_ID = "01a2b3c4-0000-7000-8000-000000000001";

let app: FastifyInstance;
let cabecalhos: Record<string, string>;

const pedir = (method: "GET" | "POST" | "PUT", url: string, payload?: object, headers = cabecalhos) => {
    return app.inject({ method, url, headers, payload });
};

/** Põe o próximo job da fila em falha, como o worker faz ao esgotar as tentativas. */
const falharProximo = async (fila: Queue, motivo: string) => {
    const worker = new Worker(fila.name, null, { connection: redis });
    const job = (await worker.getNextJob("teste"))!;

    job.opts.attempts = 1;
    await job.moveToFailed(new Error(motivo), "teste", false);
    await worker.close();
};

const gravarWebhook = async (eventoId: string, processado: boolean) => {
    const [evento] = await db
        .insert(eventosWebhook)
        .values({
            provedor: "asaas",
            evento_id: eventoId,
            conteudo: { id: eventoId, event: "PAYMENT_RECEIVED" },
            processado_em: processado ? new Date() : null,
        })
        .returning({ id: eventosWebhook.id });

    return evento!.id;
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    cabecalhos = (await criarSessaoAdmin()).cabecalhos;
});

afterAll(() => app.close());

describe("filas e falhas", () => {
    beforeEach(async () => {
        await filaPdf.add("orcamento.renderizar", { empresa_id: EMPRESA_ID, orcamento_versao_id: "v1" });
        await falharProximo(filaPdf, "Chromium indisponível");
    });

    it("resume as filas e lista as falhas com o motivo e a empresa", async () => {
        const filas: ResumoFila[] = (await pedir("GET", "/admin/sistema/filas")).json();

        expect(filas.find(({ fila }) => fila === "pdf")).toMatchObject({ falhas: 1, aguardando: 0, pausada: false });

        const falhas: ListaFalhas = (await pedir("POST", "/admin/sistema/falhas/list", FILTROS_FALHAS)).json();

        expect(falhas.total).toBe(1);
        expect(falhas.contagens).toMatchObject({ todas: 1, pdf: 1, saida: 0 });
        expect(falhas.data[0]).toMatchObject({
            fila: "pdf",
            nome: "orcamento.renderizar",
            empresa_id: EMPRESA_ID,
            motivo: "Chromium indisponível",
            tentativas: 1,
        });

        const busca: ListaFalhas = (
            await pedir("POST", "/admin/sistema/falhas/list", { ...FILTROS_FALHAS, busca: "chromium" })
        ).json();
        const outraFila: ListaFalhas = (
            await pedir("POST", "/admin/sistema/falhas/list", { ...FILTROS_FALHAS, fila: "saida" })
        ).json();

        expect(busca.total).toBe(1);
        expect(outraFila.total).toBe(0);
    });

    it("reprocessa a falha uma vez e registra na auditoria", async () => {
        const [falha] = (await pedir("POST", "/admin/sistema/falhas/list", FILTROS_FALHAS)).json().data;
        const url = `/admin/sistema/falhas/pdf/${falha.id}/reprocessar`;

        expect((await pedir("POST", url)).statusCode).toBe(204);
        expect(await filaPdf.getJobs(["waiting"])).toHaveLength(1);
        expect((await pedir("POST", url)).statusCode).toBe(404);

        const [registro] = await db.select().from(auditorias);

        expect(registro).toMatchObject({
            acao: AcaoAuditoria.REPROCESSAR,
            entidade: EntidadeAuditoria.JOBS,
            depois: { fila: "pdf", job_id: falha.id, nome: "orcamento.renderizar", empresa_id: EMPRESA_ID },
        });
    });
});

describe("webhooks", () => {
    it("mostra o estado de cada aviso e conta os processados", async () => {
        await gravarWebhook("evt_processado", true);
        await gravarWebhook("evt_perdido", false);

        const falhou = await gravarWebhook("evt_falhou", false);

        await filaPagamentos.add(
            JOB_PROCESSAR_PAGAMENTO,
            { evento_webhook_id: falhou },
            { jobId: montarIdJobPagamento(falhou) },
        );
        await falharProximo(filaPagamentos, "Asaas fora do ar");

        const lista: ListaWebhooks = (await pedir("POST", "/admin/sistema/webhooks/list", FILTROS_WEBHOOKS)).json();
        const estados = Object.fromEntries(lista.data.map((evento) => [evento.evento_id, evento.estado]));

        expect(estados).toEqual({ evt_processado: "processado", evt_perdido: "sem_job", evt_falhou: "falhou" });
        expect(lista.data.find((evento) => evento.evento_id === "evt_falhou")).toMatchObject({
            tipo: "PAYMENT_RECEIVED",
            motivo_falha: "Asaas fora do ar",
        });
        expect(lista.contagens).toEqual({ todos: 3, processados: 1, nao_processados: 2 });
    });

    it("reprocessa o aviso sem job e recusa o processado e o que já está na fila", async () => {
        const perdido = await gravarWebhook("evt_perdido", false);
        const processado = await gravarWebhook("evt_processado", true);
        const reprocessar = (id: string) => pedir("POST", `/admin/sistema/webhooks/${id}/reprocessar`);

        expect((await reprocessar(perdido)).statusCode).toBe(204);
        expect(await filaPagamentos.getJob(montarIdJobPagamento(perdido))).toBeTruthy();
        expect((await reprocessar(perdido)).json()).toEqual({ errors: ["Este aviso já está na fila."] });
        expect((await reprocessar(processado)).json()).toEqual({ errors: ["Este aviso já foi processado."] });
        expect((await reprocessar(crypto.randomUUID())).statusCode).toBe(404);

        const registros = await db.select().from(auditorias).where(eq(auditorias.entidade_id, perdido));

        expect(registros).toHaveLength(1);
    });
});

describe("permissões e Bull Board", () => {
    it("exige ver o sistema para listar e reprocessar para agir", async () => {
        const suporte = (await criarSessaoAdmin("Suporte")).cabecalhos;
        const soVer = (await criarSessaoAdmin("Suporte", { "sistema.visualizar": true })).cabecalhos;

        expect((await pedir("GET", "/admin/sistema/filas", undefined, suporte)).statusCode).toBe(403);
        expect((await pedir("GET", "/admin/sistema/filas", undefined, soVer)).statusCode).toBe(200);
        expect(
            (await pedir("POST", `/admin/sistema/webhooks/${crypto.randomUUID()}/reprocessar`, undefined, soVer))
                .statusCode,
        ).toBe(403);
    });

    it("serve o Bull Board com a sessão do admin, para ser incorporado só no admin", async () => {
        const soVer = (await criarSessaoAdmin("Suporte", { "sistema.visualizar": true })).cabecalhos;
        const leitura = await pedir("GET", `${CAMINHO_BULL_BOARD}/leitura/`, undefined, soVer);

        expect(leitura.statusCode).toBe(200);
        expect(leitura.headers["content-type"]).toContain("text/html");
        expect(leitura.headers["content-security-policy"]).toBe(`frame-ancestors ${new URL(env.ADMIN_URL).origin}`);
        expect((await pedir("GET", `${CAMINHO_BULL_BOARD}/leitura/`, undefined, {})).statusCode).toBe(401);
        expect((await pedir("GET", `${CAMINHO_BULL_BOARD}/completo/`, undefined, soVer)).statusCode).toBe(403);
        expect((await pedir("GET", `${CAMINHO_BULL_BOARD}/completo/`)).statusCode).toBe(200);
    });

    it("só aceita escrita no Bull Board vinda dele mesmo e registra na auditoria", async () => {
        const caminho = `${CAMINHO_BULL_BOARD}/completo/api/queues/pdf/pause`;
        const deOutroSite = await pedir("PUT", caminho, undefined, { ...cabecalhos, origin: "https://outro.test" });

        expect(deOutroSite.statusCode).toBe(403);

        const doProprio = await pedir("PUT", caminho, undefined, { ...cabecalhos, origin: "http://localhost:80" });

        expect(doProprio.statusCode).toBeLessThan(400);
        expect(await filaPdf.isPaused()).toBe(true);
        expect(await db.select({ acao: auditorias.acao }).from(auditorias)).toEqual([
            { acao: AcaoAuditoria.GERENCIAR_FILA },
        ]);

        await filaPdf.resume();
    });
});
