import { PermissaoAdmin } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { administradores, auditorias, usuarios } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as PlanoUtil from "../planos/plano.util";

const CLIENTE = { nome: "Ana Paula", telefone: "(42) 98888-0000", email: "", documento: "", endereco: "" };

let app: FastifyInstance;
let usuarioId: string;
let empresaId: string;

const pedirConvite = (cabecalhos: Record<string, string>, somenteLeitura: unknown, empresa = empresaId) => {
    return app.inject({
        method: "POST",
        url: `/admin/empresas/${empresa}/entrar-como-cliente`,
        headers: cabecalhos,
        payload: { somente_leitura: somenteLeitura },
    });
};

const abrirSessao = (token: string) => {
    return app.inject({
        method: "POST",
        url: "/web/suporte/entrar",
        headers: { origin: env.APP_URL },
        payload: { token },
    });
};

/** Pede o convite e troca pela sessão; devolve o cookie da plataforma e a resposta. */
const entrarComoCliente = async (cabecalhos: Record<string, string>, somenteLeitura: boolean) => {
    const convite = await pedirConvite(cabecalhos, somenteLeitura);
    const token = new URL(convite.json().url).hash.replace("#token=", "");
    const resposta = await abrirSessao(token);

    return { token, resposta, cookie: resposta.cookies[0]?.value ?? "" };
};

const chamar = (method: "GET" | "POST", url: string, cookie: string, payload?: object) => {
    return app.inject({
        method,
        url: `/web${url}`,
        headers: { origin: env.APP_URL },
        cookies: { fechadin_sessao: cookie },
        payload,
    });
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();

    const [, essencial] = await PlanoUtil.listarPublicos();

    usuarioId = await cadastrarEmpresa({ plano_id: essencial!.id });

    const [usuario] = await db.select().from(usuarios).where(eq(usuarios.id, usuarioId));

    empresaId = usuario!.empresa_id;
});

afterAll(() => app.close());

describe("entrar como cliente", () => {
    it("abre a sessão do dono só para ver, com o administrador e a auditoria", async () => {
        const { cabecalhos, administrador_id } = await criarSessaoAdmin("Suporte");
        const { resposta, cookie } = await entrarComoCliente(cabecalhos, true);

        expect(resposta.statusCode).toBe(200);
        expect(resposta.json()).toMatchObject({
            id: usuarioId,
            suporte: { administrador_id, administrador_nome: "Suporte de teste", somente_leitura: true },
        });
        expect(resposta.cookies[0]).toMatchObject({ httpOnly: true, path: "/web", maxAge: 3600 });
        expect((await chamar("GET", "/sessao", cookie)).json().suporte.somente_leitura).toBe(true);
        expect(await db.select().from(auditorias)).toMatchObject([
            {
                acao: "entrar_como_cliente",
                entidade: "empresas",
                entidade_id: empresaId,
                administrador_id,
                depois: { somente_leitura: true, usuario_id: usuarioId },
            },
        ]);
    });

    it("só para ver: lê e lista, mas recusa qualquer alteração", async () => {
        const { cabecalhos } = await criarSessaoAdmin("Suporte");
        const { cookie } = await entrarComoCliente(cabecalhos, true);

        expect((await chamar("GET", "/painel", cookie)).statusCode).toBe(200);
        expect(
            (await chamar("POST", "/clientes/list", cookie, { busca: "", direcao: "asc", page: 1, rows: 20 }))
                .statusCode,
        ).toBe(200);

        const criacao = await chamar("POST", "/clientes", cookie, CLIENTE);

        expect(criacao.statusCode).toBe(403);
        expect(criacao.json().errors).toEqual(["Sessão de suporte só para ver: nada pode ser alterado."]);
        expect(await db.select().from(auditorias)).toHaveLength(1);
    });

    it("podendo alterar: exige a permissão e registra cada alteração", async () => {
        const suporte = await criarSessaoAdmin("Suporte");

        expect((await pedirConvite(suporte.cabecalhos, false)).statusCode).toBe(403);

        const { cabecalhos, administrador_id } = await criarSessaoAdmin();
        const { cookie } = await entrarComoCliente(cabecalhos, false);

        expect((await chamar("POST", "/clientes", cookie, CLIENTE)).statusCode).toBe(200);
        expect((await chamar("POST", "/clientes", cookie, { nome: "" })).statusCode).toBe(422);
        expect(await db.select().from(auditorias).orderBy(auditorias.criado_em)).toMatchObject([
            { acao: "entrar_como_cliente", depois: { somente_leitura: false } },
            {
                acao: "alterar_como_cliente",
                entidade_id: empresaId,
                administrador_id,
                depois: { metodo: "POST", rota: "/web/clientes" },
            },
        ]);
    });

    it("o convite vale uma vez e a sessão cai quando o administrador perde a permissão", async () => {
        const { cabecalhos, administrador_id } = await criarSessaoAdmin("Suporte");
        const { token, cookie } = await entrarComoCliente(cabecalhos, true);

        expect((await abrirSessao(token)).statusCode).toBe(401);
        expect((await abrirSessao("inventado")).statusCode).toBe(401);

        await db
            .update(administradores)
            .set({ sobreposicoes: { [PermissaoAdmin.CLIENTES_ENTRAR]: false } })
            .where(eq(administradores.id, administrador_id));

        expect((await chamar("GET", "/sessao", cookie)).statusCode).toBe(401);
    });

    it("exige a permissão, valida o modo e recusa cliente inexistente", async () => {
        const semEntrada = await criarSessaoAdmin("Suporte", { [PermissaoAdmin.CLIENTES_ENTRAR]: false });
        const { cabecalhos } = await criarSessaoAdmin("Suporte");

        expect((await pedirConvite(semEntrada.cabecalhos, true)).statusCode).toBe(403);
        expect((await pedirConvite(cabecalhos, "sim")).statusCode).toBe(422);
        expect((await pedirConvite(cabecalhos, true, crypto.randomUUID())).statusCode).toBe(404);
        expect(await db.select().from(auditorias)).toHaveLength(0);
    });
});
