import { StatusAssinatura, VERSOES_DOCUMENTO } from "@fechadin/shared";
import type { Job } from "bullmq";
import { eq, inArray } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { db } from "../../db/conexao";
import {
    assinaturas,
    consentimentos,
    conversas,
    empresas,
    faturas,
    planos,
    planoVersoes,
    registrosAcesso,
    usuarios,
} from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { filaAgendados } from "../../filas/filas";
import { PROCESSADORES_AGENDADOS } from "../../filas/workers";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import { processarFilaSaida } from "../../utils/testes/processar-fila-saida";
import * as PlanoUtil from "../planos/plano.util";
import { JOB_LIMPAR_ACESSOS, JOB_REMOVER_ARQUIVOS, JOB_VERIFICAR_INATIVIDADE } from "./privacidade.jobs";
import * as RegistroAcessoUtil from "./registro-acesso.util";

const SENHA = "senha-de-teste";
const DIA_MS = 24 * 60 * 60 * 1000;

let app: FastifyInstance;
let empresaJoao: string;
let empresaMaria: string;
let usuarioJoao: string;

const chamar = (method: "GET" | "POST", url: string, token: string, payload?: object) => {
    return app.inject({
        method,
        url: `/web${url}`,
        headers: { origin: env.APP_URL, "user-agent": "Navegador de teste" },
        cookies: { fechadin_sessao: token },
        payload,
    });
};

const entrar = async (email: string) => {
    const resposta = await chamar("POST", "/login", "", { email, senha: SENHA });

    return resposta.cookies[0]!.value;
};

const diasAtras = (dias: number) => new Date(Date.now() - dias * DIA_MS);

/** Põe o cadastro e os logins da empresa no passado, como se ela estivesse sem uso há tantos dias. */
const deixarSemUso = async (empresaId: string, dias: number) => {
    await db
        .update(empresas)
        .set({ criado_em: diasAtras(dias) })
        .where(eq(empresas.id, empresaId));
    await db
        .update(registrosAcesso)
        .set({ criado_em: diasAtras(dias) })
        .where(eq(registrosAcesso.empresa_id, empresaId));
};

const verificarInatividade = () => {
    return PROCESSADORES_AGENDADOS[JOB_VERIFICAR_INATIVIDADE]!({} as Job);
};

const contarEmpresas = async () => (await db.select({ id: empresas.id }).from(empresas)).map(({ id }) => id);

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();

    const [, plano] = await PlanoUtil.listarPublicos();

    usuarioJoao = await cadastrarEmpresa({ plano_id: plano!.id });
    await cadastrarEmpresa({ plano_id: plano!.id, email: "maria@empresa.test", whatsapp: "42988887777" });

    const [joao, maria] = await db
        .select({ empresa_id: usuarios.empresa_id })
        .from(usuarios)
        .where(inArray(usuarios.email, ["joao@empresa.test", "maria@empresa.test"]))
        .orderBy(usuarios.email);

    empresaJoao = joao!.empresa_id;
    empresaMaria = maria!.empresa_id;
});

afterAll(() => app.close());

describe("aceite dos documentos", () => {
    it("o cadastro aceita a versão publicada dos quatro documentos", async () => {
        const sessao = await chamar("GET", "/sessao", await entrar("joao@empresa.test"));
        const aceites = await db.select().from(consentimentos).where(eq(consentimentos.usuario_id, usuarioJoao));

        expect(sessao.json().documentos_pendentes).toEqual([]);
        expect(aceites.map(({ tipo, versao_documento }) => `${tipo}:${versao_documento}`).sort()).toEqual([
            "cookies:2026-12-20",
            "dpa:2026-12-20",
            "privacidade:2026-12-20",
            "termos:2026-12-20",
        ]);
    });

    it("pede de novo o documento com versão nova e grava o aceite só do próprio usuário", async () => {
        const tokenJoao = await entrar("joao@empresa.test");
        const tokenMaria = await entrar("maria@empresa.test");
        const versaoAnterior = VERSOES_DOCUMENTO.termos;

        VERSOES_DOCUMENTO.termos = "2027-01";

        try {
            expect((await chamar("GET", "/sessao", tokenJoao)).json().documentos_pendentes).toEqual(["termos"]);

            const recusado = await chamar("POST", "/documentos/aceitar", tokenJoao, { aceite: false });

            expect(recusado.statusCode).toBe(422);

            const aceito = await chamar("POST", "/documentos/aceitar", tokenJoao, { aceite: true });

            expect(aceito.statusCode).toBe(200);
            expect(aceito.json().documentos_pendentes).toEqual([]);

            // Repetir não grava outra linha.
            await chamar("POST", "/documentos/aceitar", tokenJoao, { aceite: true });

            const novos = await db
                .select({ usuario_id: consentimentos.usuario_id })
                .from(consentimentos)
                .where(eq(consentimentos.versao_documento, "2027-01"));

            expect(novos).toEqual([{ usuario_id: usuarioJoao }]);
            expect((await chamar("GET", "/sessao", tokenMaria)).json().documentos_pendentes).toEqual(["termos"]);
        } finally {
            VERSOES_DOCUMENTO.termos = versaoAnterior;
        }
    });

    it("exclui a conta sem aceitar a versão nova e com o assistente pendente", async () => {
        const token = await entrar("joao@empresa.test");
        const versaoAnterior = VERSOES_DOCUMENTO.termos;

        VERSOES_DOCUMENTO.termos = "2027-01";

        try {
            const sessao = await chamar("GET", "/sessao", token);

            expect(sessao.json()).toMatchObject({ documentos_pendentes: ["termos"], assistente_pendente: true });

            const resposta = await chamar("POST", "/privacidade/excluir-conta", token, { senha: SENHA });

            expect(resposta.statusCode).toBe(204);
            expect(await contarEmpresas()).toEqual([empresaMaria]);
        } finally {
            VERSOES_DOCUMENTO.termos = versaoAnterior;
        }
    });

    it("o admin na sessão de suporte não aceita pelo usuário nem conta como acesso", async () => {
        const { cabecalhos } = await criarSessaoAdmin();
        const convite = await app.inject({
            method: "POST",
            url: `/admin/empresas/${empresaJoao}/entrar-como-cliente`,
            headers: cabecalhos,
            payload: { somente_leitura: false },
        });
        const sessao = await app.inject({
            method: "POST",
            url: "/web/suporte/entrar",
            headers: { origin: env.APP_URL },
            payload: { token: new URL(convite.json().url).hash.replace("#token=", "") },
        });
        const resposta = await chamar("POST", "/documentos/aceitar", sessao.cookies[0]!.value, { aceite: true });

        expect(resposta.statusCode).toBe(403);
        expect(await db.$count(registrosAcesso)).toBe(0);
    });
});

describe("registros de acesso", () => {
    it("guarda IP e navegador de cada login, na empresa de quem entrou", async () => {
        await entrar("joao@empresa.test");
        await entrar("joao@empresa.test");
        await entrar("maria@empresa.test");

        const registros = await db.select().from(registrosAcesso);

        expect(registros.filter(({ empresa_id }) => empresa_id === empresaJoao)).toHaveLength(2);
        expect(registros.filter(({ empresa_id }) => empresa_id === empresaMaria)).toHaveLength(1);
        expect(registros[0]).toMatchObject({ ip: "127.0.0.1", user_agent: "Navegador de teste" });
    });

    it("o job apaga só o que passou de 6 meses, de qualquer empresa", async () => {
        await entrar("joao@empresa.test");
        await entrar("maria@empresa.test");
        await db
            .update(registrosAcesso)
            .set({ criado_em: diasAtras(190) })
            .where(eq(registrosAcesso.empresa_id, empresaJoao));

        await PROCESSADORES_AGENDADOS[JOB_LIMPAR_ACESSOS]!({} as Job);

        const restantes = await db.select({ empresa_id: registrosAcesso.empresa_id }).from(registrosAcesso);

        expect(restantes).toEqual([{ empresa_id: empresaMaria }]);
        expect(RegistroAcessoUtil.calcularLimite(new Date("2026-12-18T12:00:00Z")).toISOString()).toBe(
            "2026-06-18T12:00:00.000Z",
        );
    });

    it("continua depois que a conta é excluída, sem empresa nem usuário", async () => {
        await entrar("joao@empresa.test");
        await db.delete(empresas).where(eq(empresas.id, empresaJoao));

        expect(
            await db
                .select({ empresa_id: registrosAcesso.empresa_id, usuario_id: registrosAcesso.usuario_id })
                .from(registrosAcesso),
        ).toEqual([{ empresa_id: null, usuario_id: null }]);
    });
});

describe("contas sem uso", () => {
    it("avisa por e-mail e WhatsApp aos 83 dias, uma vez só, e não mexe na outra empresa", async () => {
        await deixarSemUso(empresaJoao, 85);

        await verificarInatividade();
        await verificarInatividade();

        const { mensagens, emails } = await processarFilaSaida();

        expect(emails).toHaveLength(1);
        expect(emails[0]).toMatchObject({ para: "joao@empresa.test" });
        expect(emails[0]!.assunto).toMatch(/será excluída em \d{2}\/\d{2}\/\d{4}/);
        expect(mensagens).toEqual([expect.objectContaining({ wa_id: "5542999991234", template: "conta_inativa" })]);

        const [maria] = await db
            .select({ avisada: empresas.inatividade_avisada_em })
            .from(empresas)
            .where(eq(empresas.id, empresaMaria));

        expect(maria!.avisada).toBeNull();
    });

    it("exclui a avisada depois dos 90 dias e de 7 dias do aviso, mantendo as faturas", async () => {
        await deixarSemUso(empresaJoao, 92);
        await deixarSemUso(empresaMaria, 92);
        await db
            .update(empresas)
            .set({ inatividade_avisada_em: diasAtras(8) })
            .where(eq(empresas.id, empresaJoao));
        await db
            .update(empresas)
            .set({ inatividade_avisada_em: diasAtras(3) })
            .where(eq(empresas.id, empresaMaria));
        await db.insert(faturas).values({
            empresa_id: empresaJoao,
            tipo: "assinatura",
            status: "paga",
            descricao: "Plano Essencial",
            valor_centavos: 3990,
            vencimento: "2026-08-01",
            url_pagamento: "https://pagamento.test",
            provedor: "simulado",
            provedor_cobranca_id: "cobranca-1",
        });

        await verificarInatividade();

        expect(await contarEmpresas()).toEqual([empresaMaria]);
        expect(await db.select({ empresa_id: faturas.empresa_id }).from(faturas)).toEqual([{ empresa_id: null }]);

        const remocoes = await filaAgendados.getJobs(["delayed", "waiting"]);

        expect(remocoes.filter(({ name }) => name === JOB_REMOVER_ARQUIVOS).map(({ data }) => data)).toContainEqual({
            empresa_id: empresaJoao,
        });
    });

    it("login ou mensagem no WhatsApp depois do aviso cancelam a exclusão", async () => {
        await deixarSemUso(empresaJoao, 92);
        await deixarSemUso(empresaMaria, 92);
        await db.update(empresas).set({ inatividade_avisada_em: diasAtras(8) });

        await entrar("joao@empresa.test");
        await db.insert(conversas).values({ empresa_id: empresaMaria, ultima_mensagem_em: new Date() });

        await verificarInatividade();

        expect((await contarEmpresas()).sort()).toEqual([empresaJoao, empresaMaria].sort());

        const { emails } = await processarFilaSaida();

        expect(emails).toHaveLength(0);
    });

    it("nunca avisa nem exclui quem tem assinatura paga ou cortesia", async () => {
        const [plano] = await db
            .select({ versao_id: planoVersoes.id })
            .from(planoVersoes)
            .innerJoin(planos, eq(planos.id, planoVersoes.plano_id))
            .where(eq(planos.nome, "Essencial"));

        await deixarSemUso(empresaJoao, 120);
        await deixarSemUso(empresaMaria, 120);
        await db.update(empresas).set({ inatividade_avisada_em: diasAtras(30) });
        await db
            .update(assinaturas)
            .set({ status: StatusAssinatura.ATIVA, plano_versao_id: plano!.versao_id })
            .where(eq(assinaturas.empresa_id, empresaJoao));
        await db
            .update(assinaturas)
            .set({ status: StatusAssinatura.ATIVA, cortesia: true })
            .where(eq(assinaturas.empresa_id, empresaMaria));

        await verificarInatividade();

        expect(await contarEmpresas()).toHaveLength(2);
        expect((await processarFilaSaida()).emails).toHaveLength(0);
    });

    it("o plano grátis ativo também sai por falta de uso", async () => {
        const [gratis] = await db
            .select({ versao_id: planoVersoes.id })
            .from(planoVersoes)
            .innerJoin(planos, eq(planos.id, planoVersoes.plano_id))
            .where(eq(planos.nome, "Grátis"));

        await deixarSemUso(empresaJoao, 92);
        await db
            .update(empresas)
            .set({ inatividade_avisada_em: diasAtras(8) })
            .where(eq(empresas.id, empresaJoao));
        await db
            .update(assinaturas)
            .set({ status: StatusAssinatura.ATIVA, plano_versao_id: gratis!.versao_id, teste_termina_em: null })
            .where(eq(assinaturas.empresa_id, empresaJoao));

        await verificarInatividade();

        expect(await contarEmpresas()).toEqual([empresaMaria]);
    });
});
