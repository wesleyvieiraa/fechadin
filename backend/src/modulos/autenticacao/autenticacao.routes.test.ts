import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { redis } from "../../config/redis";
import { filaSaida } from "../../filas/filas";
import { db } from "../../db/conexao";
import { usuarios } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import { processarFilaSaida } from "../../utils/testes/processar-fila-saida";
import * as PlanoUtil from "../planos/plano.util";

const CREDENCIAIS = { email: "joao@empresa.test", senha: "senha-de-teste" };
const WHATSAPP = "(42) 99999-1234";

let app: FastifyInstance;
let usuarioId: string;
let planoId: string;

const enviar = (url: string, dados: object = {}, token?: string) => {
    return app.inject({
        method: "POST",
        url,
        headers: { origin: env.APP_URL },
        cookies: token ? { fechadin_sessao: token } : {},
        payload: dados,
    });
};

const buscarSessao = (token: string) => app.inject({ url: "/web/sessao", cookies: { fechadin_sessao: token } });

const entrar = async () => (await enviar("/web/login", CREDENCIAIS)).cookies[0]!.value;

const receberCodigo = async (url: string) => {
    expect((await enviar(url, { canal: "whatsapp", whatsapp: WHATSAPP })).statusCode).toBe(200);

    return (await processarFilaSaida()).mensagens[0]!.parametros[0]!;
};

const DESTINO_WHATSAPP = { canal: "whatsapp", whatsapp: WHATSAPP };
const SENHA_NOVA = { senha: "outra-senha", confirmacao_senha: "outra-senha" };

const conferirCodigo = async (destino: object, codigo: string): Promise<string> => {
    const resposta = await enviar("/web/redefinir-senha/conferir", { ...destino, codigo });

    expect(resposta.statusCode).toBe(200);

    return resposta.json().token;
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();

    planoId = (await PlanoUtil.listarPublicos())[0]!.id;
    usuarioId = await cadastrarEmpresa({ plano_id: planoId });
});

afterAll(() => app.close());

describe("login por senha", () => {
    it("abre a sessão com cookie restrito à plataforma", async () => {
        const resposta = await enviar("/web/login", { ...CREDENCIAIS, email: "JOAO@empresa.test" });

        expect(resposta.statusCode).toBe(200);
        expect(resposta.json()).toMatchObject({ id: usuarioId, plano_nome: "Grátis", assinatura_status: "ativa" });
        expect(resposta.json()).not.toHaveProperty("senha_hash");
        expect(resposta.cookies[0]).toMatchObject({ httpOnly: true, sameSite: "Strict", path: "/web" });
    });

    it("responde igual para e-mail e senha errados e bloqueia depois de 10 tentativas", async () => {
        const emailErrado = await enviar("/web/login", { ...CREDENCIAIS, email: "outro@empresa.test" });

        for (let i = 0; i < 10; i++) {
            const senhaErrada = await enviar("/web/login", { ...CREDENCIAIS, senha: "errada" });

            expect(senhaErrada.statusCode).toBe(401);
            expect(senhaErrada.json()).toEqual(emailErrado.json());
        }

        expect((await enviar("/web/login", CREDENCIAIS)).statusCode).toBe(429);
    });

    it("recusa a escrita vinda de outra origem", async () => {
        const resposta = await app.inject({
            method: "POST",
            url: "/web/login",
            headers: { origin: "https://site-malicioso.test" },
            payload: CREDENCIAIS,
        });

        expect(resposta.statusCode).toBe(403);
    });
});

describe("login pelo WhatsApp", () => {
    it("entra com o código recebido, que só vale uma vez", async () => {
        const codigo = await receberCodigo("/web/login/codigo");
        const resposta = await enviar("/web/login/whatsapp", { whatsapp: WHATSAPP, codigo });

        expect(resposta.statusCode).toBe(200);
        expect((await buscarSessao(resposta.cookies[0]!.value)).json().id).toBe(usuarioId);
        expect((await enviar("/web/login/whatsapp", { whatsapp: WHATSAPP, codigo })).statusCode).toBe(422);
    });

    it("não revela que o número não tem conta nem envia mensagem", async () => {
        const semConta = { whatsapp: "(42) 98888-7777" };
        const resposta = await enviar("/web/login/codigo", semConta);

        expect(resposta.statusCode).toBe(200);
        expect(resposta.json()).toEqual({ aguardar_segundos: 120 });
        expect((await enviar("/web/login/codigo", semConta)).statusCode).toBe(429);
        expect(await processarFilaSaida()).toEqual({ mensagens: [], emails: [] });
    });

    it("não guarda o código legível na fila", async () => {
        await enviar("/web/login/codigo", { whatsapp: WHATSAPP });

        const [job] = await filaSaida.getJobs(["waiting"]);
        const dados = JSON.stringify(job!.data);
        const [mensagem] = (await processarFilaSaida()).mensagens;

        expect(dados).not.toContain(`"${mensagem!.parametros[0]}"`);
    });

    it("não aceita o código de entrada para trocar a senha", async () => {
        const codigo = await receberCodigo("/web/login/codigo");
        const resposta = await enviar("/web/redefinir-senha/conferir", { ...DESTINO_WHATSAPP, codigo });

        expect(resposta.statusCode).toBe(422);
    });
});

describe("espera para reenviar o código", () => {
    const pedir = (ip: string, whatsapp = WHATSAPP) => {
        return app.inject({
            method: "POST",
            url: "/web/login/codigo",
            headers: { origin: env.APP_URL, "user-agent": `navegador-${ip}` },
            remoteAddress: ip,
            payload: { whatsapp },
        });
    };

    const buscarChaveEspera = async () => (await redis.keys("codigo_verificacao:login:*:reenvio"))[0]!;

    it("recusa outro pedido por 2 minutos, mesmo de outro navegador, IP ou com o número escrito diferente", async () => {
        expect((await pedir("10.0.0.1")).json()).toEqual({ aguardar_segundos: 120 });
        await redis.pexpire(await buscarChaveEspera(), 45_000);

        const resposta = await pedir("10.0.0.2", "42 999991234");

        expect(resposta.statusCode).toBe(429);
        expect(resposta.json().aguardar_segundos).toBeGreaterThan(40);
        expect(resposta.json().aguardar_segundos).toBeLessThanOrEqual(45);
        expect((await processarFilaSaida()).mensagens).toHaveLength(1);
    });

    it("não recomeça a contagem nem invalida o código quando o pedido é recusado", async () => {
        const codigo = await receberCodigo("/web/login/codigo");

        await redis.pexpire(await buscarChaveEspera(), 45_000);
        await pedir("10.0.0.1");

        expect(await redis.pttl(await buscarChaveEspera())).toBeLessThanOrEqual(45_000);
        expect((await enviar("/web/login/whatsapp", { whatsapp: WHATSAPP, codigo })).statusCode).toBe(200);
    });

    it("envia só um código quando os pedidos chegam juntos", async () => {
        const respostas = await Promise.all(["10.0.0.1", "10.0.0.2", "10.0.0.3"].map((ip) => pedir(ip)));

        expect(respostas.map(({ statusCode }) => statusCode).sort()).toEqual([200, 429, 429]);
        expect((await processarFilaSaida()).mensagens).toHaveLength(1);
    });

    it("libera depois do prazo", async () => {
        await pedir("10.0.0.1");
        await redis.del(await buscarChaveEspera());

        expect((await pedir("10.0.0.1")).statusCode).toBe(200);
    });
});

describe("redefinir senha", () => {
    it("troca a senha e derruba as sessões abertas", async () => {
        const tokenAntigo = await entrar();
        const codigo = await receberCodigo("/web/redefinir-senha/codigo");
        const token = await conferirCodigo(DESTINO_WHATSAPP, codigo);
        const resposta = await enviar("/web/redefinir-senha", { token, ...SENHA_NOVA });

        expect(resposta.statusCode).toBe(200);
        expect((await buscarSessao(tokenAntigo)).statusCode).toBe(401);
        expect((await buscarSessao(resposta.cookies[0]!.value)).statusCode).toBe(200);
        expect((await enviar("/web/login", CREDENCIAIS)).statusCode).toBe(401);
        expect((await enviar("/web/login", { ...CREDENCIAIS, senha: "outra-senha" })).statusCode).toBe(200);
    });

    it("exige a confirmação igual, sem gastar o token, que só vale uma vez", async () => {
        const token = await conferirCodigo(DESTINO_WHATSAPP, await receberCodigo("/web/redefinir-senha/codigo"));
        const diferente = await enviar("/web/redefinir-senha", { token, ...SENHA_NOVA, confirmacao_senha: "errada" });
        const semConfirmacao = await enviar("/web/redefinir-senha", { token, senha: SENHA_NOVA.senha });

        expect([diferente.statusCode, semConfirmacao.statusCode]).toEqual([422, 422]);
        expect(diferente.json().errors).toEqual(["As senhas não são iguais."]);
        expect((await enviar("/web/redefinir-senha", { token, ...SENHA_NOVA })).statusCode).toBe(200);
        expect((await enviar("/web/redefinir-senha", { token, ...SENHA_NOVA })).statusCode).toBe(422);
    });

    it("recusa o código errado na conferência e o token inventado na troca", async () => {
        const codigo = await receberCodigo("/web/redefinir-senha/codigo");
        const codigoErrado = codigo === "111111" ? "222222" : "111111";
        const conferencia = await enviar("/web/redefinir-senha/conferir", {
            ...DESTINO_WHATSAPP,
            codigo: codigoErrado,
        });
        const troca = await enviar("/web/redefinir-senha", { token: "inventado", ...SENHA_NOVA });

        expect([conferencia.statusCode, troca.statusCode]).toEqual([422, 422]);
        expect((await enviar("/web/login", CREDENCIAIS)).statusCode).toBe(200);
    });
});

describe("redefinir senha por e-mail", () => {
    const DESTINO = { canal: "email", email: "JOAO@empresa.test" };

    it("troca a senha com o código recebido e marca o e-mail como verificado", async () => {
        expect((await enviar("/web/redefinir-senha/codigo", DESTINO)).statusCode).toBe(200);

        const { mensagens, emails } = await processarFilaSaida();
        const codigo = emails[0]!.texto.match(/\d{6}/)![0];

        expect(mensagens).toEqual([]);
        expect(emails[0]!.para).toBe(CREDENCIAIS.email);

        const token = await conferirCodigo(DESTINO, codigo);
        const resposta = await enviar("/web/redefinir-senha", { token, ...SENHA_NOVA });
        const [usuario] = await db.select().from(usuarios).where(eq(usuarios.id, usuarioId));

        expect(resposta.statusCode).toBe(200);
        expect(usuario!.email_verificado_em).not.toBeNull();
        expect((await enviar("/web/login", { ...CREDENCIAIS, senha: "outra-senha" })).statusCode).toBe(200);
    });

    it("não revela que o e-mail não tem conta nem envia mensagem", async () => {
        const resposta = await enviar("/web/redefinir-senha/codigo", { canal: "email", email: "outro@empresa.test" });

        expect(resposta.statusCode).toBe(200);
        expect(await processarFilaSaida()).toEqual({ mensagens: [], emails: [] });
    });

    it("não aceita o código do WhatsApp no lugar do código do e-mail", async () => {
        const codigo = await receberCodigo("/web/redefinir-senha/codigo");
        const resposta = await enviar("/web/redefinir-senha/conferir", { ...DESTINO, codigo });

        expect(resposta.statusCode).toBe(422);
    });
});

describe("sessão", () => {
    it("encerra no logout", async () => {
        const token = await entrar();

        expect((await enviar("/web/logout", {}, token)).statusCode).toBe(204);
        expect((await buscarSessao(token)).statusCode).toBe(401);
    });

    it("cada usuário só vê a própria empresa", async () => {
        const token = await entrar();

        await cadastrarEmpresa({
            plano_id: planoId,
            nome: "Maria",
            email: "maria@empresa.test",
            whatsapp: "42988887777",
        });

        const sessaoMaria = await enviar("/web/login", { email: "maria@empresa.test", senha: CREDENCIAIS.senha });
        const empresaMaria = sessaoMaria.json().empresa_id;

        expect((await buscarSessao(token)).json()).toMatchObject({ id: usuarioId, empresa_nome: "João Silva" });
        expect((await buscarSessao(token)).json().empresa_id).not.toBe(empresaMaria);
    });

    it("perde o acesso quando o usuário é excluído e não abre o painel administrativo", async () => {
        const token = await entrar();
        const admin = await app.inject({ url: "/admin/sessao", cookies: { fechadin_sessao: token } });

        expect(admin.statusCode).toBe(401);

        await db.delete(usuarios).where(eq(usuarios.id, usuarioId));

        expect((await buscarSessao(token)).statusCode).toBe(401);
    });
});
