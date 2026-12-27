import { extrairDiaBrasilia, obterFimDoDiaBrasilia, somarDias, StatusAssinatura, StatusFatura } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { db } from "../../db/conexao";
import { assinaturas, empresas, faturas, iaUsos } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { assinaturasFalsas, simularEvento } from "../../integracoes/pagamentos/pagamentos.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { ENDERECO_COBRANCA } from "../../utils/testes/endereco-cobranca";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as AtrasoUtil from "../assinaturas/atraso.util";
import * as ContratacaoUtil from "../assinaturas/contratacao.util";
import * as PagamentoUtil from "../assinaturas/pagamento.util";
import * as PlanoUtil from "../planos/plano.util";
import * as PainelAdminUtil from "./painel-admin.util";

const HOJE = extrairDiaBrasilia(new Date());
const DOCUMENTO = "529.982.247-25";
const ESSENCIAL_CENTAVOS = 3_990;

let app: FastifyInstance;
let planoEssencial: string;
let quantidadeEmpresas = 0;

const ontem = () => new Date(obterFimDoDiaBrasilia(somarDias(HOJE, -1)).getTime() - 60_000);

const criarEmpresa = async () => {
    quantidadeEmpresas++;
    await cadastrarEmpresa({
        plano_id: planoEssencial,
        email: `empresa${quantidadeEmpresas}@empresa.test`,
        whatsapp: `4299999${String(quantidadeEmpresas).padStart(4, "0")}`,
    });

    const [empresa] = await db
        .select({ id: empresas.id })
        .from(empresas)
        .orderBy(empresas.criado_em)
        .offset(quantidadeEmpresas - 1)
        .limit(1);

    return empresa!.id;
};

const mudar = (empresaId: string, mudancas: Partial<typeof assinaturas.$inferInsert>) => {
    return db.update(assinaturas).set(mudancas).where(eq(assinaturas.empresa_id, empresaId));
};

/** Teste vencido, contrata e paga a primeira fatura hoje. */
const assinar = async (empresaId: string, ciclo: "mensal" | "anual" = "mensal") => {
    await mudar(empresaId, { teste_termina_em: ontem() });
    await db.transaction((transacao) =>
        ContratacaoUtil.contratar(transacao, empresaId, {
            ...ENDERECO_COBRANCA,
            plano_id: planoEssencial,
            ciclo,
            documento: DOCUMENTO,
            cupom: "",
        }),
    );

    const [pendente] = await db.select().from(faturas).where(eq(faturas.empresa_id, empresaId));

    await PagamentoUtil.registrar(simularEvento(pendente!.provedor_cobranca_id, StatusFatura.PAGA).cobranca);
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    assinaturasFalsas.clear();
    quantidadeEmpresas = 0;
    await semearFuncionalidades();
    await semearPlanos();

    planoEssencial = (await PlanoUtil.listarPublicos())[1]!.id;
});

afterAll(() => app.close());

describe("painel do admin", () => {
    it("soma MRR, inadimplência, conversão e cancelamentos a partir das assinaturas", async () => {
        const mensal = await criarEmpresa();
        const anual = await criarEmpresa();
        const cancelada = await criarEmpresa();
        const reativada = await criarEmpresa();
        const atrasada = await criarEmpresa();
        const testeVencido = await criarEmpresa();
        const cortesia = await criarEmpresa();

        await criarEmpresa();

        for (const empresaId of [mensal, cancelada, reativada, atrasada]) {
            await assinar(empresaId);
        }

        await assinar(anual, "anual");
        await db.transaction((transacao) => ContratacaoUtil.cancelar(transacao, cancelada));
        await db.transaction((transacao) => ContratacaoUtil.cancelar(transacao, reativada));
        await db.transaction((transacao) => ContratacaoUtil.reativar(transacao, reativada));
        await mudar(atrasada, { status: StatusAssinatura.EM_ATRASO });
        await mudar(testeVencido, { teste_termina_em: ontem() });
        await db.transaction((transacao) => AtrasoUtil.verificar(transacao, testeVencido));
        await mudar(cortesia, { cortesia: true, cortesia_termina_em: null, status: StatusAssinatura.ATIVA });

        const [empresaQualquer] = await db.select({ id: empresas.id }).from(empresas).limit(1);

        await db.insert(iaUsos).values({
            empresa_id: empresaQualquer!.id,
            tarefa: "extracao_orcamento",
            provedor: "anthropic",
            modelo: "claude-haiku-5-5",
            prompt_versao: 1,
            tentativa: 1,
            status: "sucesso",
            tokens_entrada: 0,
            tokens_saida: 0,
            tokens_cache: 0,
            tokens_escrita_cache: 0,
            segundos_audio: 0,
            preco_snapshot: { entrada: 0, saida: 0, cache: 0, escrita_cache: 0, minuto: 0 },
            custo_usd: 0.5,
            cotacao_usd_brl: 6,
            cotacao_dia: HOJE,
            fator_cambio: 1,
            custo_brl: 3,
            latencia_ms: 1000,
        });

        const painel = await PainelAdminUtil.montar();
        const mensalidadeAnual = Math.round((ESSENCIAL_CENTAVOS * 10) / 12);

        expect(painel.assinantes_ativos).toBe(5);
        expect(painel.mrr_centavos).toBe(ESSENCIAL_CENTAVOS * 4 + mensalidadeAnual);
        expect(painel.inadimplencia).toEqual({
            quantidade: 1,
            percentual: 20,
            mrr_em_risco_centavos: ESSENCIAL_CENTAVOS,
        });
        expect(painel.conversao).toEqual({ testes_encerrados: 6, convertidos: 5, percentual: 83.3 });
        expect(painel.cancelamentos).toEqual({ quantidade: 1, mrr_perdido_centavos: ESSENCIAL_CENTAVOS });
        expect(painel.em_teste).toBe(1);
        expect(painel.em_cortesia).toBe(1);
        expect(painel.cadastros_mes).toBe(8);
        expect(painel.cadastros_total).toBe(8);
        expect(painel.custo_ia_brl).toBe(3);
        expect(painel.por_dia).toHaveLength(30);
        expect(painel.por_dia.at(-1)).toEqual({ dia: HOJE, cadastros: 8, orcamentos: 0 });
    });

    it("responde a qualquer administrador logado e recusa sem sessão", async () => {
        const { cabecalhos } = await criarSessaoAdmin("Suporte");

        expect((await app.inject({ method: "GET", url: "/admin/painel", headers: cabecalhos })).statusCode).toBe(200);
        expect((await app.inject({ method: "GET", url: "/admin/painel" })).statusCode).toBe(401);
    });
});
