import { PermissaoAdmin, type SobreposicoesPermissao, TODAS_PERMISSOES } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { db } from "../../db/conexao";
import { administradores, auditorias, perfisAcesso } from "../../db/schema";
import { criarSessaoAdmin, obterPerfil } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as Codigo2faUtil from "../autenticacao-admin/codigo-2fa.util";

type Sessao = Awaited<ReturnType<typeof criarSessaoAdmin>>;
type Metodo = "GET" | "POST" | "PATCH" | "DELETE";

const NOVO = {
    nome: "Bia",
    email: "Bia@fechadin.test",
    senha: "senha-bem-comprida",
    sobreposicoes: {} as SobreposicoesPermissao,
};
const PERFIL = {
    nome: "Financeiro",
    descricao: "",
    permissoes: [PermissaoAdmin.CLIENTES_VISUALIZAR, PermissaoAdmin.ASSINATURA_VALORES],
};

let app: FastifyInstance;
let total: Sessao;
/** Suporte que também cuida dos acessos. */
let gestor: Sessao;
let perfilSuporteId: string;
let perfilTotalId: string;

const chamar = (sessao: Sessao, method: Metodo, url: string, payload?: object) => {
    return app.inject({ method, url: `/admin${url}`, headers: sessao.cabecalhos, payload });
};

const criar = (sessao: Sessao, dados: object = {}) => {
    return chamar(sessao, "POST", "/administradores", { ...NOVO, perfil_id: perfilSuporteId, ...dados });
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();

    total = await criarSessaoAdmin();
    gestor = await criarSessaoAdmin("Suporte", {
        [PermissaoAdmin.ADMINISTRADORES_VISUALIZAR]: true,
        [PermissaoAdmin.ADMINISTRADORES_CRIAR]: true,
        [PermissaoAdmin.ADMINISTRADORES_EDITAR]: true,
        [PermissaoAdmin.ADMINISTRADORES_EXCLUIR]: true,
        [PermissaoAdmin.PERFIS_VISUALIZAR]: true,
        [PermissaoAdmin.PERFIS_CRIAR]: true,
        [PermissaoAdmin.PERFIS_EDITAR]: true,
    });
    perfilSuporteId = await obterPerfil("Suporte");
    perfilTotalId = await obterPerfil("Administrador");
});

afterAll(() => app.close());

describe("perfis de acesso", () => {
    it("lista com o total primeiro, e cria, edita e exclui com auditoria", async () => {
        const criado = await chamar(total, "POST", "/perfis-acesso", PERFIL);
        const { id } = criado.json();
        const editado = await chamar(total, "PATCH", `/perfis-acesso/${id}`, { ...PERFIL, nome: "Cobrança" });

        expect(criado.statusCode).toBe(200);
        expect(editado.json()).toMatchObject({ nome: "Cobrança", quantidade_administradores: 0 });
        expect((await chamar(total, "GET", "/perfis-acesso")).json()).toMatchObject([
            { nome: "Administrador", acesso_total: true, permissoes: TODAS_PERMISSOES },
            { nome: "Cobrança" },
            { nome: "Suporte", quantidade_administradores: 1 },
        ]);
        expect((await chamar(total, "DELETE", `/perfis-acesso/${id}`)).statusCode).toBe(204);
        expect((await db.select().from(auditorias)).map(({ acao }) => acao)).toEqual(["criar", "editar", "excluir"]);
    });

    it("recusa dependência faltando, nome repetido, perfil em uso e mudança no acesso total", async () => {
        const semDependencia = { ...PERFIL, permissoes: [PermissaoAdmin.ASSINATURA_FATURAS] };

        expect((await chamar(total, "POST", "/perfis-acesso", semDependencia)).statusCode).toBe(422);
        expect((await chamar(total, "POST", "/perfis-acesso", { ...PERFIL, nome: "suporte" })).statusCode).toBe(422);
        expect((await chamar(total, "DELETE", `/perfis-acesso/${perfilSuporteId}`)).statusCode).toBe(422);
        expect((await chamar(total, "PATCH", `/perfis-acesso/${perfilTotalId}`, PERFIL)).statusCode).toBe(422);
    });

    it("ninguém cria perfil com mais acesso do que o seu nem muda o próprio", async () => {
        const maior = { ...PERFIL, permissoes: [PermissaoAdmin.PLANOS_VISUALIZAR] };

        expect((await chamar(gestor, "POST", "/perfis-acesso", maior)).statusCode).toBe(403);
        expect((await chamar(gestor, "POST", "/perfis-acesso", PERFIL)).statusCode).toBe(200);
        expect((await chamar(gestor, "PATCH", `/perfis-acesso/${perfilSuporteId}`, PERFIL)).statusCode).toBe(422);
    });

    it("muda o acesso de quem está no perfil na hora", async () => {
        const suporte = await criarSessaoAdmin("Suporte");
        const listar = () =>
            chamar(suporte, "POST", "/empresas/list", {
                busca: "",
                page: 1,
                rows: 10,
                ordenar_por: "nome",
                direcao: "asc",
            });

        expect((await listar()).statusCode).toBe(200);

        await db
            .update(perfisAcesso)
            .set({ permissoes: [PermissaoAdmin.PLANOS_VISUALIZAR] })
            .where(eq(perfisAcesso.id, perfilSuporteId));

        expect((await listar()).statusCode).toBe(403);
    });
});

describe("administradores", () => {
    it("cria com o 2FA em QR Code, sem guardar o segredo na auditoria", async () => {
        const resposta = await criar(total);
        const { administrador, segredo_2fa } = resposta.json();
        const login = await app.inject({
            method: "POST",
            url: "/admin/login",
            headers: { origin: total.cabecalhos.origin },
            payload: { email: "bia@fechadin.test", senha: NOVO.senha },
        });
        const codigo = await app.inject({
            method: "POST",
            url: "/admin/login/codigo",
            headers: { origin: total.cabecalhos.origin },
            cookies: { fechadin_admin_2fa: login.cookies[0]!.value },
            payload: { codigo_2fa: Codigo2faUtil.gerarCodigo(segredo_2fa.segredo), confiar_navegador: false },
        });

        expect(administrador).toMatchObject({ email: "bia@fechadin.test", perfil: { nome: "Suporte" } });
        expect(segredo_2fa.qr_code).toMatch(/^data:image\/png/);
        expect(codigo.json()).toMatchObject({ nome: "Bia", perfil: { nome: "Suporte" } });
        expect(JSON.stringify(await db.select().from(auditorias))).not.toContain(segredo_2fa.segredo);
    });

    it("recusa e-mail repetido, senha curta e sobreposição incoerente", async () => {
        const incoerente = { sobreposicoes: { [PermissaoAdmin.CLIENTES_VISUALIZAR]: false } };

        expect((await criar(total)).statusCode).toBe(200);
        expect((await criar(total)).statusCode).toBe(422);
        expect((await criar(total, { email: "outra@fechadin.test", senha: "curta" })).statusCode).toBe(422);
        expect((await criar(total, { email: "outra@fechadin.test", ...incoerente })).statusCode).toBe(422);
        expect(
            (
                await criar(total, {
                    email: "outra@fechadin.test",
                    perfil_id: perfilTotalId,
                    sobreposicoes: { [PermissaoAdmin.PLANOS_EDITAR]: false },
                })
            ).statusCode,
        ).toBe(422);
    });

    it("ninguém dá mais acesso do que tem nem mexe em quem tem mais", async () => {
        const dados = { ...NOVO, senha: "", perfil_id: perfilTotalId };

        expect((await criar(gestor, { perfil_id: perfilTotalId })).statusCode).toBe(403);
        expect((await criar(gestor, { sobreposicoes: { [PermissaoAdmin.PLANOS_VISUALIZAR]: true } })).statusCode).toBe(
            403,
        );
        expect((await criar(gestor)).statusCode).toBe(200);

        const url = `/administradores/${total.administrador_id}`;

        expect((await chamar(gestor, "PATCH", url, { ...dados, senha: "senha-trocada-123" })).statusCode).toBe(403);
        expect((await chamar(gestor, "POST", `${url}/redefinir-2fa`)).statusCode).toBe(403);
        expect((await chamar(gestor, "DELETE", url)).statusCode).toBe(403);
    });

    it("ninguém muda nem exclui o próprio acesso", async () => {
        const url = `/administradores/${total.administrador_id}`;
        const dados = { ...NOVO, senha: "" };

        expect((await chamar(total, "PATCH", url, { ...dados, perfil_id: perfilSuporteId })).statusCode).toBe(422);
        expect((await chamar(total, "PATCH", url, { ...dados, perfil_id: perfilTotalId })).statusCode).toBe(200);
        expect((await chamar(total, "DELETE", url)).statusCode).toBe(422);
    });

    it("não tira a última conta com acesso total", async () => {
        const quaseTotal = await criarSessaoAdmin(
            "Suporte",
            Object.fromEntries(TODAS_PERMISSOES.map((permissao) => [permissao, true])),
        );

        expect((await chamar(quaseTotal, "DELETE", `/administradores/${total.administrador_id}`)).statusCode).toBe(422);
    });

    it("trocar a senha ou o 2FA encerra as sessões abertas", async () => {
        const suporte = await criarSessaoAdmin("Suporte");
        const url = `/administradores/${suporte.administrador_id}`;
        const dados = { ...NOVO, perfil_id: perfilSuporteId };

        expect((await chamar(total, "PATCH", url, { ...dados, senha: "" })).statusCode).toBe(200);
        expect((await chamar(suporte, "GET", "/sessao")).statusCode).toBe(200);
        expect((await chamar(total, "PATCH", url, dados)).statusCode).toBe(200);
        expect((await chamar(suporte, "GET", "/sessao")).statusCode).toBe(401);

        const outra = await criarSessaoAdmin("Suporte");
        const redefinido = await chamar(total, "POST", `/administradores/${outra.administrador_id}/redefinir-2fa`);

        expect(redefinido.json().segredo).toHaveLength(32);
        expect((await chamar(outra, "GET", "/sessao")).statusCode).toBe(401);
    });

    it("exige a permissão de cada ação", async () => {
        const suporte = await criarSessaoAdmin("Suporte");
        const respostas = [
            await chamar(suporte, "GET", "/perfis-acesso"),
            await chamar(suporte, "POST", "/perfis-acesso", PERFIL),
            await chamar(suporte, "POST", "/administradores/list", {}),
            await criar(suporte),
            await chamar(suporte, "DELETE", `/administradores/${total.administrador_id}`),
        ];

        expect(respostas.map(({ statusCode }) => statusCode)).toEqual([403, 403, 403, 403, 403]);
        expect(await db.select().from(administradores)).toHaveLength(3);
    });
});
