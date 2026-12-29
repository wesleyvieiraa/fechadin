import { extrairDiaBrasilia } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { db } from "../../db/conexao";
import { auditorias, usuarios } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as AssinaturaUtil from "../assinaturas/assinatura.util";
import * as PlanoUtil from "../planos/plano.util";

const FILTROS = { busca: "", page: 1, rows: 15, ordenar_por: "criado_em", direcao: "asc" };

let app: FastifyInstance;
let cabecalhosSuporte: Record<string, string>;
let cabecalhosAdmin: Record<string, string>;
let empresaTesteId: string;
let empresaGratisId: string;

const criarEmpresa = async (dados: Parameters<typeof cadastrarEmpresa>[0]) => {
    const usuarioId = await cadastrarEmpresa(dados);
    const [usuario] = await db.select().from(usuarios).where(eq(usuarios.id, usuarioId));

    return usuario!.empresa_id;
};

const listar = (filtros: object = {}) => {
    return app.inject({
        method: "POST",
        url: "/admin/empresas/list",
        headers: cabecalhosSuporte,
        payload: { ...FILTROS, ...filtros },
    });
};

const alterarPrazo = (empresaId: string, ultimoDia: string) => {
    return app.inject({
        method: "POST",
        url: `/admin/empresas/${empresaId}/alterar-prazo-teste`,
        headers: cabecalhosSuporte,
        payload: { ultimo_dia: ultimoDia },
    });
};

const somarDias = (dias: number) => extrairDiaBrasilia(new Date(Date.now() + dias * 86_400_000));

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();

    const [gratis, essencial] = await PlanoUtil.listarPublicos();

    cabecalhosSuporte = (await criarSessaoAdmin("Suporte")).cabecalhos;
    cabecalhosAdmin = (await criarSessaoAdmin()).cabecalhos;
    empresaTesteId = await criarEmpresa({ plano_id: essencial!.id });
    empresaGratisId = await criarEmpresa({
        plano_id: gratis!.id,
        nome: "Maria",
        email: "maria@pinturas.test",
        whatsapp: "42988887777",
    });
});

afterAll(() => app.close());

describe("POST /admin/empresas/list", () => {
    it("lista com plano e teste, e busca por nome, e-mail e WhatsApp", async () => {
        const resposta = await listar();

        expect(resposta.json()).toMatchObject({
            total: 2,
            data: [
                { id: empresaTesteId, plano_nome: "Essencial", assinatura_status: "em_teste" },
                { id: empresaGratisId, plano_nome: "Grátis", assinatura_status: "ativa", teste_termina_em: null },
            ],
        });

        for (const busca of ["joao", "JOAO@empresa", "(42) 99999-1234"]) {
            expect((await listar({ busca })).json().data).toMatchObject([{ id: empresaTesteId }]);
        }
    });

    it("exige sessão do admin", async () => {
        const resposta = await app.inject({ method: "POST", url: "/admin/empresas/list", payload: FILTROS });

        expect(resposta.statusCode).toBe(403);
    });
});

describe("alterar prazo do teste", () => {
    it("muda só o cliente escolhido e registra a auditoria", async () => {
        const resposta = await alterarPrazo(empresaTesteId, somarDias(30));

        expect(resposta.statusCode).toBe(200);
        expect(extrairDiaBrasilia(new Date(resposta.json().teste_termina_em))).toBe(somarDias(30));
        expect(await db.select().from(auditorias)).toMatchObject([
            { acao: "alterar_prazo_teste", entidade_id: empresaTesteId },
        ]);
        expect((await listar({ busca: "maria" })).json().data[0].teste_termina_em).toBeNull();
    });

    it("recusa data passada, cliente fora do teste e cliente inexistente", async () => {
        expect((await alterarPrazo(empresaTesteId, somarDias(-1))).statusCode).toBe(422);
        expect((await alterarPrazo(empresaGratisId, somarDias(5))).statusCode).toBe(422);
        expect((await alterarPrazo(crypto.randomUUID(), somarDias(5))).statusCode).toBe(404);
        expect(await db.select().from(auditorias)).toHaveLength(0);
    });
});

describe("/admin/configuracoes", () => {
    const PADRAO = { dias_teste: 7, agrupamento_segundos: 45, comissao_link_percentual: 0 };

    const editar = (headers: Record<string, string>, diasTeste: unknown) => {
        return app.inject({
            method: "PATCH",
            url: "/admin/configuracoes",
            headers,
            payload: { ...PADRAO, dias_teste: diasTeste },
        });
    };

    it("começa em 7 dias, aceita mudança do admin e não altera quem já está em teste", async () => {
        const antes = (await listar({ busca: "joao" })).json().data[0].teste_termina_em;
        const inicial = await app.inject({ url: "/admin/configuracoes", headers: cabecalhosAdmin });

        expect(inicial.json()).toEqual(PADRAO);
        expect((await editar(cabecalhosAdmin, 14)).json()).toEqual({ ...PADRAO, dias_teste: 14 });
        expect((await listar({ busca: "joao" })).json().data[0].teste_termina_em).toBe(antes);
    });

    it("exige permissão e valida os dias", async () => {
        expect((await editar(cabecalhosSuporte, 14)).statusCode).toBe(403);
        expect((await editar(cabecalhosAdmin, 0)).statusCode).toBe(422);
        expect((await editar(cabecalhosAdmin, undefined)).statusCode).toBe(422);
    });
});

describe("calcularFimTeste", () => {
    it("termina no fim do último dia em Brasília, inclusive perto da meia-noite UTC", () => {
        expect(AssinaturaUtil.calcularFimTeste(new Date("2026-12-16T01:00:00Z"), 7).toISOString()).toBe(
            "2026-12-23T02:59:59.999Z",
        );
    });
});
