import { PermissaoAdmin, TODAS_PERMISSOES } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import { administradores, auditorias } from "../../db/schema";
import { obterPerfil } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import { autenticarAdmin, exigirPermissao } from "../../utils/autenticacao";
import * as AdministradorUtil from "./administrador.util";
import * as Codigo2faUtil from "./codigo-2fa.util";

const EMAIL = "ana@fechadin.test";
const SENHA = "senha-de-teste-123";

let app: FastifyInstance;
let administradorId: string;
let segredo2fa: string;

const enviarLogin = (
    dados: Record<string, unknown> = {},
    origem = env.ADMIN_URL,
    cookies: Record<string, string> = {},
) => {
    return app.inject({
        method: "POST",
        url: "/admin/login",
        headers: { origin: origem },
        cookies,
        payload: { email: EMAIL, senha: SENHA, ...dados },
    });
};

const enviarCodigo = (codigo: string, cookies: Record<string, string>, confiarNavegador = false) => {
    return app.inject({
        method: "POST",
        url: "/admin/login/codigo",
        headers: { origin: env.ADMIN_URL },
        cookies,
        payload: { codigo_2fa: codigo, confiar_navegador: confiarNavegador },
    });
};

/** Passa pela senha e devolve o cookie que a etapa do código exige. */
const conferirSenha = async () => {
    const resposta = await enviarLogin();

    return { fechadin_admin_2fa: resposta.cookies[0]!.value };
};

const entrarComCodigo = async (cookies: Record<string, string> = {}) => {
    return enviarCodigo(Codigo2faUtil.gerarCodigo(segredo2fa), { ...cookies, ...(await conferirSenha()) });
};

const buscarCodigoErrado = () => {
    return ["000000", "111111", "222222", "333333"].find((codigo) => !Codigo2faUtil.conferir(segredo2fa, codigo))!;
};

const lerTokenSessao = (resposta: Awaited<ReturnType<typeof enviarCodigo>>) => {
    return resposta.cookies.find(({ name }) => name === "fechadin_admin")!.value;
};

const buscarSessao = (token?: string) => {
    return app.inject({ url: "/admin/sessao", cookies: token ? { fechadin_admin: token } : {} });
};

const entrar = async () => {
    return lerTokenSessao(await entrarComCodigo());
};

beforeAll(async () => {
    app = await criarApp();
    app.get(
        "/teste-permissao",
        { preHandler: [autenticarAdmin, exigirPermissao(PermissaoAdmin.PLANOS_EDITAR)] },
        async () => "liberado",
    );
});

beforeEach(async () => {
    await limparDados();

    const criado = await AdministradorUtil.criar(db, {
        nome: "Ana",
        email: EMAIL,
        senha: SENHA,
        perfil_id: await obterPerfil("Administrador"),
    });

    administradorId = criado.administrador.id;
    segredo2fa = criado.segredo_2fa;
});

afterAll(async () => {
    await app.close();
});

describe("POST /admin/login", () => {
    it("confere a senha sem abrir a sessão", async () => {
        const resposta = await enviarLogin({ email: "ANA@fechadin.test" });

        expect(resposta.statusCode).toBe(204);
        expect(resposta.cookies).toHaveLength(1);
        expect(resposta.cookies[0]).toMatchObject({
            name: "fechadin_admin_2fa",
            httpOnly: true,
            sameSite: "Strict",
            path: "/admin/login",
        });
        expect((await buscarSessao(resposta.cookies[0]!.value)).statusCode).toBe(401);
        expect(await db.select().from(auditorias)).toHaveLength(0);
    });

    it("responde igual para e-mail ou senha errados", async () => {
        const respostas = [await enviarLogin({ email: "outro@fechadin.test" }), await enviarLogin({ senha: "errada" })];

        for (const resposta of respostas) {
            expect(resposta.statusCode).toBe(401);
            expect(resposta.json()).toEqual({ errors: ["E-mail ou senha incorretos."] });
            expect(resposta.cookies).toHaveLength(0);
        }
    });

    it("exige os campos do schema", async () => {
        const resposta = await enviarLogin({ email: "ana", senha: "" });

        expect(resposta.statusCode).toBe(422);
        expect(resposta.json().errors).toHaveLength(2);
    });

    it("bloqueia o e-mail depois de 10 tentativas, mesmo com a senha certa", async () => {
        for (let i = 0; i < 10; i++) {
            expect((await enviarLogin({ senha: "errada" })).statusCode).toBe(401);
        }

        expect((await enviarLogin()).statusCode).toBe(429);
    });

    it("bloqueia o IP depois de 30 tentativas com e-mails diferentes", async () => {
        for (let i = 0; i < 30; i++) {
            expect((await enviarLogin({ email: `pessoa${i}@fechadin.test` })).statusCode).toBe(401);
        }

        expect((await enviarLogin()).statusCode).toBe(429);
    });

    it("recusa origem diferente do painel e requisição sem origem", async () => {
        const outraOrigem = await enviarLogin({}, "https://site-malicioso.test");
        const semOrigem = await app.inject({ method: "POST", url: "/admin/login", payload: {} });

        expect(outraOrigem.statusCode).toBe(403);
        expect(semOrigem.statusCode).toBe(403);
    });
});

describe("POST /admin/login/codigo", () => {
    it("abre a sessão, devolve só os dados públicos e registra a auditoria", async () => {
        const resposta = await entrarComCodigo();

        expect(resposta.statusCode).toBe(200);
        expect(resposta.json()).toEqual({
            id: administradorId,
            nome: "Ana",
            email: EMAIL,
            perfil: { id: await obterPerfil("Administrador"), nome: "Administrador", acesso_total: true },
            permissoes: TODAS_PERMISSOES,
        });
        expect(resposta.cookies.find(({ name }) => name === "fechadin_admin")).toMatchObject({
            httpOnly: true,
            sameSite: "Strict",
            path: "/admin",
        });

        const registros = await db.select().from(auditorias);

        expect(registros).toHaveLength(1);
        expect(registros[0]).toMatchObject({ administrador_id: administradorId, acao: "entrar" });
    });

    it("recusa o código certo de quem não passou pela senha", async () => {
        const codigo = Codigo2faUtil.gerarCodigo(segredo2fa);

        expect((await enviarCodigo(codigo, {})).statusCode).toBe(401);
        expect((await enviarCodigo(codigo, { fechadin_admin_2fa: "inventado" })).statusCode).toBe(401);
    });

    it("deixa tentar de novo depois de um código errado", async () => {
        const cookies = await conferirSenha();
        const errado = await enviarCodigo(buscarCodigoErrado(), cookies);

        expect(errado.statusCode).toBe(422);
        expect(errado.cookies).toHaveLength(0);
        expect((await enviarCodigo(Codigo2faUtil.gerarCodigo(segredo2fa), cookies)).statusCode).toBe(200);
    });

    it("encerra a etapa pendente depois de entrar", async () => {
        const cookies = await conferirSenha();

        await enviarCodigo(Codigo2faUtil.gerarCodigo(segredo2fa), cookies);

        expect((await enviarCodigo(Codigo2faUtil.gerarCodigo(segredo2fa), cookies)).statusCode).toBe(401);
    });

    it("não aceita o mesmo código duas vezes", async () => {
        const codigo = Codigo2faUtil.gerarCodigo(segredo2fa);

        expect((await enviarCodigo(codigo, await conferirSenha())).statusCode).toBe(200);
        expect((await enviarCodigo(codigo, await conferirSenha())).statusCode).toBe(422);
    });

    it("bloqueia depois de 10 códigos errados, mesmo conferindo a senha de novo", async () => {
        const cookies = await conferirSenha();

        for (let i = 0; i < 10; i++) {
            expect((await enviarCodigo(buscarCodigoErrado(), cookies)).statusCode).toBe(422);
        }

        expect((await entrarComCodigo()).statusCode).toBe(429);
    });

    it("exige os 6 dígitos", async () => {
        expect((await enviarCodigo("12", await conferirSenha())).statusCode).toBe(422);
    });

    it("troca a sessão ao entrar de novo", async () => {
        const tokenAntigo = await entrar();

        await redis.del(...(await redis.keys("codigo_2fa_usado:*")));

        const resposta = await entrarComCodigo({ fechadin_admin: tokenAntigo });

        expect(resposta.statusCode).toBe(200);
        expect((await buscarSessao(tokenAntigo)).statusCode).toBe(401);
        expect((await buscarSessao(lerTokenSessao(resposta))).statusCode).toBe(200);
    });
});

describe("navegador confiável", () => {
    /** Entra com o código marcando o navegador e devolve o cookie dele. */
    const confiarNavegador = async () => {
        const codigo = Codigo2faUtil.gerarCodigo(segredo2fa);
        const resposta = await enviarCodigo(codigo, await conferirSenha(), true);
        const cookie = resposta.cookies.find(({ name }) => name === "fechadin_admin_navegador")!;

        return { cookie, cookies: { fechadin_admin_navegador: cookie.value } };
    };

    const entrarNoNavegador = (cookies: Record<string, string>, dados: Record<string, unknown> = {}) => {
        return enviarLogin(dados, env.ADMIN_URL, cookies);
    };

    it("só grava o cookie quando pedido", async () => {
        const resposta = await entrarComCodigo();

        expect(resposta.statusCode).toBe(200);
        expect(resposta.cookies.some(({ name }) => name === "fechadin_admin_navegador")).toBe(false);
    });

    it("entra só com a senha, abre a sessão e registra a auditoria", async () => {
        const { cookie, cookies } = await confiarNavegador();
        const resposta = await entrarNoNavegador(cookies);

        expect(cookie).toMatchObject({
            httpOnly: true,
            sameSite: "Strict",
            path: "/admin/login",
            maxAge: 30 * 24 * 60 * 60,
        });
        expect(resposta.statusCode).toBe(200);
        expect(resposta.json().id).toBe(administradorId);
        expect((await buscarSessao(lerTokenSessao(resposta))).statusCode).toBe(200);
        expect(await db.select().from(auditorias)).toHaveLength(2);
    });

    it("continua exigindo a senha certa", async () => {
        const { cookies } = await confiarNavegador();

        expect((await entrarNoNavegador(cookies, { senha: "errada" })).statusCode).toBe(401);
    });

    it("pede o código com o cookie inventado ou vencido", async () => {
        const { cookies } = await confiarNavegador();

        expect((await entrarNoNavegador({ fechadin_admin_navegador: "inventado" })).statusCode).toBe(204);

        await redis.del(...(await redis.keys("navegador_admin:*")));

        expect((await entrarNoNavegador(cookies)).statusCode).toBe(204);
    });

    it("não vale para outro administrador", async () => {
        const { cookies } = await confiarNavegador();

        await AdministradorUtil.criar(db, {
            nome: "Bia",
            email: "bia@fechadin.test",
            senha: SENHA,
            perfil_id: await obterPerfil("Administrador"),
        });

        const resposta = await entrarNoNavegador(cookies, { email: "bia@fechadin.test" });

        expect(resposta.statusCode).toBe(204);
        expect(resposta.cookies.some(({ name }) => name === "fechadin_admin")).toBe(false);
    });

    it("deixa de valer quando a senha ou o 2FA são trocados", async () => {
        const { cookies } = await confiarNavegador();

        await db.update(administradores).set({ sessoes_validas_desde: new Date(Date.now() + 1000) });

        expect((await entrarNoNavegador(cookies)).statusCode).toBe(204);
    });

    it("continua confiável depois do logout", async () => {
        const { cookies } = await confiarNavegador();
        const token = lerTokenSessao(await entrarNoNavegador(cookies));

        await app.inject({
            method: "POST",
            url: "/admin/logout",
            headers: { origin: env.ADMIN_URL },
            cookies: { ...cookies, fechadin_admin: token },
        });

        expect((await buscarSessao(token)).statusCode).toBe(401);
        expect((await entrarNoNavegador(cookies)).statusCode).toBe(200);
    });
});

describe("sessão do admin", () => {
    it("devolve o administrador logado", async () => {
        const resposta = await buscarSessao(await entrar());

        expect(resposta.statusCode).toBe(200);
        expect(resposta.json().id).toBe(administradorId);
    });

    it("responde 401 sem cookie ou com token inventado", async () => {
        expect((await buscarSessao()).statusCode).toBe(401);
        expect((await buscarSessao("inventado")).statusCode).toBe(401);
    });

    it("não guarda o token em texto puro no Redis", async () => {
        const token = await entrar();
        const chaves = await redis.keys("sessao_admin:*");

        expect(chaves).toHaveLength(1);
        expect(chaves[0]).not.toContain(token);
    });

    it("encerra a sessão no logout", async () => {
        const token = await entrar();
        const resposta = await app.inject({
            method: "POST",
            url: "/admin/logout",
            headers: { origin: env.ADMIN_URL },
            cookies: { fechadin_admin: token },
        });

        expect(resposta.statusCode).toBe(204);
        expect((await buscarSessao(token)).statusCode).toBe(401);
    });

    it("perde o acesso quando o administrador é excluído", async () => {
        const token = await entrar();

        await db.delete(administradores).where(eq(administradores.id, administradorId));

        expect((await buscarSessao(token)).statusCode).toBe(401);
    });
});

describe("exigirPermissao", () => {
    it("aplica na hora a mudança de perfil", async () => {
        const token = await entrar();
        const acessar = () => app.inject({ url: "/teste-permissao", cookies: { fechadin_admin: token } });

        expect((await acessar()).statusCode).toBe(200);

        await db.update(administradores).set({ perfil_id: await obterPerfil("Suporte") });

        expect((await acessar()).statusCode).toBe(403);
    });
});
