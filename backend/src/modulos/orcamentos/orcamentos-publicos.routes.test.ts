import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { orcamentoEventos, orcamentos, orcamentoVersoes } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import { processarFilaSaida } from "../../utils/testes/processar-fila-saida";
import * as PlanoUtil from "../planos/plano.util";
import { expirarVencidos } from "./orcamento.util";

const DADOS = {
    cliente: { nome: "Ana Paula", telefone: "(42) 98888-0000", email: "ana@cliente.test", documento: "" },
    itens: [{ descricao: "Pintura", quantidade: 2, unidade: "un", valor_unitario_centavos: 50_000 }],
    desconto_centavos: 0,
    pagamento: "Pix",
    validade_dias: 15,
    observacoes: "",
};

const ONTEM = new Date(Date.now() - 24 * 60 * 60 * 1000);

let app: FastifyInstance;
let sessaoGratis: string;
let sessaoEssencial: string;
let outraSessao: string;

const chamar = (method: "GET" | "POST" | "PATCH", url: string, sessao: string, payload?: object) => {
    return app.inject({
        method,
        url: `/web${url}`,
        headers: { origin: env.APP_URL },
        cookies: { fechadin_sessao: sessao },
        payload,
    });
};

const chamarPublico = (method: "GET" | "POST", url: string, payload?: object, origin = env.APP_URL) => {
    return app.inject({
        method,
        url: `/publico/orcamentos/${url}`,
        headers: { origin, "user-agent": "Navegador de teste" },
        remoteAddress: "203.0.113.7",
        payload,
    });
};

const entrar = async (email: string) => {
    return (await chamar("POST", "/login", "", { email, senha: "senha-de-teste" })).cookies[0]!.value;
};

/** Orçamento da empresa do plano Essencial, com o token do link. */
const criar = async () => {
    const { id, link_publico } = (await chamar("POST", "/orcamentos", sessaoEssencial, DADOS)).json();

    return { id: id as string, token: (link_publico as string).split("/o/")[1]! };
};

const buscar = async (id: string) => (await chamar("GET", `/orcamentos/${id}`, sessaoEssencial)).json();

const vencer = async (id: string) => {
    const [versao] = await db.select().from(orcamentoVersoes).where(eq(orcamentoVersoes.orcamento_id, id));

    await db.update(orcamentos).set({ valido_ate: ONTEM }).where(eq(orcamentos.id, id));
    await db
        .update(orcamentoVersoes)
        .set({ conteudo: { ...versao!.conteudo, valido_ate: ONTEM.toISOString() } })
        .where(eq(orcamentoVersoes.orcamento_id, id));
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();

    const [gratis, essencial] = await PlanoUtil.listarPublicos();

    await cadastrarEmpresa({ plano_id: gratis!.id });
    await cadastrarEmpresa({ plano_id: essencial!.id, email: "maria@empresa.test", whatsapp: "42988887777" });
    await cadastrarEmpresa({ plano_id: essencial!.id, email: "outra@empresa.test", whatsapp: "42977776666" });

    sessaoGratis = await entrar("joao@empresa.test");
    sessaoEssencial = await entrar("maria@empresa.test");
    outraSessao = await entrar("outra@empresa.test");
});

afterAll(() => app.close());

describe("compartilhar", () => {
    it("só o plano com o link recebe o endereço, aleatório por orçamento", async () => {
        const primeiro = await criar();
        const segundo = await criar();
        const semLink = (await chamar("POST", "/orcamentos", sessaoGratis, DADOS)).json();

        expect(primeiro.token).toMatch(/^[\w-]{43}$/);
        expect(primeiro.token).not.toBe(segundo.token);
        expect(semLink.link_publico).toBeNull();
        expect((await chamar("POST", `/orcamentos/${semLink.id}/enviar`, sessaoGratis)).statusCode).toBe(403);
    });

    it("marca como enviado uma vez, sem rebaixar o status, e só para a própria empresa", async () => {
        const { id, token } = await criar();

        expect((await chamar("POST", `/orcamentos/${id}/enviar`, outraSessao)).statusCode).toBe(404);
        expect((await chamar("POST", `/orcamentos/${id}/enviar`, "")).statusCode).toBe(401);
        expect((await chamar("POST", `/orcamentos/${id}/enviar`, sessaoEssencial)).json().status).toBe("enviado");

        await chamarPublico("POST", `${token}/visualizar`);

        const repetido = (await chamar("POST", `/orcamentos/${id}/enviar`, sessaoEssencial)).json();

        expect(repetido.status).toBe("visualizado");
        expect(repetido.eventos.map((evento: { tipo: string }) => evento.tipo)).toEqual(["enviado", "visualizado"]);
    });
});

describe("abrir o link", () => {
    it("mostra o orçamento sem o contato do cliente e sem cache", async () => {
        const { token } = await criar();
        const resposta = await chamarPublico("GET", token);

        expect(resposta.json()).toMatchObject({
            situacao: "disponivel",
            status: "gerado",
            aprovacao: null,
            com_marca_dagua: false,
            conteudo: { total_centavos: 100_000 },
        });
        expect(resposta.json().conteudo.cliente).toEqual({ nome: "Ana Paula" });
        expect(resposta.headers["cache-control"]).toBe("no-store");
        expect((await chamarPublico("GET", "token-que-nao-existe")).statusCode).toBe(404);
    });

    it("registra e avisa só a primeira visita, mesmo com duas ao mesmo tempo", async () => {
        const { id, token } = await criar();

        await Promise.all([1, 2, 3].map(() => chamarPublico("POST", `${token}/visualizar`)));

        const eventos = await db.select().from(orcamentoEventos);
        const { mensagens } = await processarFilaSaida();

        expect(eventos).toHaveLength(1);
        expect(eventos[0]).toMatchObject({ tipo: "visualizado", ip: "203.0.113.7", user_agent: "Navegador de teste" });
        expect((await buscar(id)).status).toBe("visualizado");
        expect(mensagens).toEqual([
            { wa_id: "5542988887777", template: "orcamento_visualizado", parametros: ["Ana Paula", "Nº 0001"] },
        ]);
    });

    it("recusa escrita vinda de outro site", async () => {
        const { token } = await criar();
        const resposta = await chamarPublico("POST", `${token}/aprovar`, { nome: "Ana Paula" }, "https://outro.test");

        expect(resposta.statusCode).toBe(403);
    });
});

describe("aprovar", () => {
    it("guarda nome, IP, navegador e hash da versão, e avisa a empresa", async () => {
        const { id, token } = await criar();
        const resposta = await chamarPublico("POST", `${token}/aprovar`, { nome: " Ana Paula Ribeiro " });
        const [versao] = await db.select().from(orcamentoVersoes).where(eq(orcamentoVersoes.orcamento_id, id));
        const [evento] = await db.select().from(orcamentoEventos);

        expect(resposta.json()).toMatchObject({ status: "aprovado", aprovacao: { nome: "Ana Paula Ribeiro" } });
        expect(evento).toMatchObject({
            tipo: "aprovado",
            nome: "Ana Paula Ribeiro",
            ip: "203.0.113.7",
            user_agent: "Navegador de teste",
            versao_hash: versao!.hash,
        });
        expect((await processarFilaSaida()).mensagens).toMatchObject([
            { template: "orcamento_aprovado", parametros: ["Ana Paula Ribeiro", "Nº 0001"] },
        ]);
    });

    it("aprova uma vez só e não aceita pedido de alteração depois", async () => {
        const { token } = await criar();
        const respostas = await Promise.all(
            [1, 2].map(() => chamarPublico("POST", `${token}/aprovar`, { nome: "Ana Paula" })),
        );
        const pedido = await chamarPublico("POST", `${token}/pedir-alteracao`, { mensagem: "Trocar a cor" });

        expect(respostas.map((resposta) => resposta.statusCode).sort()).toEqual([200, 422]);
        expect(pedido.json()).toEqual({ errors: ["Este orçamento já foi aprovado."] });
        expect(await db.select().from(orcamentoEventos)).toHaveLength(1);
    });

    it("exige o nome", async () => {
        const { token } = await criar();

        expect((await chamarPublico("POST", `${token}/aprovar`, { nome: "  " })).statusCode).toBe(422);
        expect((await chamarPublico("POST", `${token}/aprovar`)).statusCode).toBe(422);
    });
});

describe("pedir alteração", () => {
    it("leva o texto para a empresa e ainda deixa aprovar", async () => {
        const { id, token } = await criar();

        expect((await chamarPublico("POST", `${token}/pedir-alteracao`, { mensagem: "" })).statusCode).toBe(422);
        await chamarPublico("POST", `${token}/pedir-alteracao`, { mensagem: "Trocar a cor" });

        expect(await buscar(id)).toMatchObject({
            status: "alteracao_solicitada",
            eventos: [{ tipo: "alteracao_solicitada", mensagem: "Trocar a cor" }],
        });
        expect((await processarFilaSaida()).mensagens).toMatchObject([{ template: "alteracao_solicitada" }]);
        expect((await chamarPublico("POST", `${token}/aprovar`, { nome: "Ana Paula" })).statusCode).toBe(200);
        expect((await buscar(id)).status).toBe("aprovado");
    });
});

describe("link que não vale mais", () => {
    it("vencido sem aprovação esconde o conteúdo e recusa resposta", async () => {
        const { id, token } = await criar();

        await vencer(id);

        expect((await chamarPublico("GET", token)).json()).toEqual({
            situacao: "vencido",
            empresa: { nome: expect.any(String), telefone: null },
        });
        expect((await chamarPublico("POST", `${token}/aprovar`, { nome: "Ana Paula" })).statusCode).toBe(422);
        expect((await chamar("POST", `/orcamentos/${id}/enviar`, sessaoEssencial)).statusCode).toBe(422);

        await chamarPublico("POST", `${token}/visualizar`);
        expect(await db.select().from(orcamentoEventos)).toHaveLength(0);
    });

    it("aprovado continua abrindo depois da validade", async () => {
        const { id, token } = await criar();

        await chamarPublico("POST", `${token}/aprovar`, { nome: "Ana Paula" });
        await vencer(id);

        expect((await chamarPublico("GET", token)).json()).toMatchObject({
            situacao: "disponivel",
            aprovacao: { nome: "Ana Paula" },
        });
    });

    it("de uma versão antiga diz que o orçamento foi atualizado", async () => {
        const { id, token } = await criar();

        await db.update(orcamentos).set({ versao_atual: 2 }).where(eq(orcamentos.id, id));

        expect((await chamarPublico("GET", token)).json()).toMatchObject({ situacao: "atualizado" });
        expect((await chamarPublico("POST", `${token}/aprovar`, { nome: "Ana Paula" })).statusCode).toBe(422);
    });

    it("o job marca como expirado só o vencido sem aprovação", async () => {
        const vencido = await criar();
        const aprovado = await criar();
        const noPrazo = await criar();

        await chamarPublico("POST", `${aprovado.token}/aprovar`, { nome: "Ana Paula" });
        await vencer(vencido.id);
        await vencer(aprovado.id);
        await expirarVencidos();

        expect((await buscar(vencido.id)).status).toBe("expirado");
        expect((await buscar(aprovado.id)).status).toBe("aprovado");
        expect((await buscar(noPrazo.id)).status).toBe("gerado");
    });
});

describe("editar", () => {
    const editar = (id: string, sessao: string, dados: object = {}) => {
        return chamar("PATCH", `/orcamentos/${id}`, sessao, { ...DADOS, ...dados });
    };

    it("cria a versão 2 com link novo, e o link antigo avisa que foi atualizado", async () => {
        const { id, token } = await criar();

        await chamarPublico("POST", `${token}/pedir-alteracao`, { mensagem: "Tira o desconto" });

        const [original] = await db.select().from(orcamentoVersoes).where(eq(orcamentoVersoes.orcamento_id, id));
        const resposta = await editar(id, sessaoEssencial, { desconto_centavos: 10_000, validade_dias: 30 });
        const orcamento = resposta.json();
        const tokenNovo = orcamento.link_publico.split("/o/")[1];

        expect(resposta.statusCode).toBe(200);
        expect(orcamento).toMatchObject({
            status: "gerado",
            pdf_url: null,
            conteudo: { numero: 1, versao: 2, total_centavos: 90_000 },
            versoes: [
                { numero: 1, total_centavos: 100_000 },
                { numero: 2, total_centavos: 90_000 },
            ],
        });
        expect(tokenNovo).not.toBe(token);
        expect((await chamarPublico("GET", token)).json().situacao).toBe("atualizado");
        expect((await chamarPublico("GET", tokenNovo)).json()).toMatchObject({
            situacao: "disponivel",
            conteudo: { total_centavos: 90_000 },
        });
        expect((await chamarPublico("POST", `${token}/aprovar`, { nome: "Ana" })).statusCode).toBe(422);
        expect((await chamarPublico("POST", `${tokenNovo}/aprovar`, { nome: "Ana" })).statusCode).toBe(200);

        const [intacta] = await db.select().from(orcamentoVersoes).where(eq(orcamentoVersoes.id, original!.id));

        expect(intacta).toEqual(original);
    });

    it("recusa o aprovado, o vencido e dados inválidos, sem criar versão", async () => {
        const aprovado = await criar();
        const vencido = await criar();
        const emAberto = await criar();

        await chamarPublico("POST", `${aprovado.token}/aprovar`, { nome: "Ana" });
        await vencer(vencido.id);

        expect((await editar(aprovado.id, sessaoEssencial)).statusCode).toBe(422);
        expect((await editar(vencido.id, sessaoEssencial)).statusCode).toBe(422);
        expect((await editar(emAberto.id, sessaoEssencial, { itens: [] })).statusCode).toBe(422);
        expect((await editar(emAberto.id, sessaoEssencial, { desconto_centavos: 100_001 })).statusCode).toBe(422);
        expect((await buscar(aprovado.id)).status).toBe("aprovado");
        expect(await db.select().from(orcamentoVersoes)).toHaveLength(3);
    });

    it("não gasta cota e numera edições simultâneas em sequência", async () => {
        const criados = await Promise.all([1, 2, 3].map(() => chamar("POST", "/orcamentos", sessaoGratis, DADOS)));
        const { id } = criados[0]!.json();

        expect((await chamar("POST", "/orcamentos", sessaoGratis, DADOS)).statusCode).toBe(429);

        const edicoes = await Promise.all([1, 2, 3].map(() => editar(id, sessaoGratis)));
        const orcamento = (await chamar("GET", `/orcamentos/${id}`, sessaoGratis)).json();

        expect(edicoes.map((resposta) => resposta.statusCode)).toEqual([200, 200, 200]);
        expect(orcamento.versoes.map((versao: { numero: number }) => versao.numero)).toEqual([1, 2, 3, 4]);
    });

    it("uma empresa não edita o orçamento da outra", async () => {
        const { id } = await criar();

        expect((await editar(id, outraSessao)).statusCode).toBe(404);
        expect((await editar(id, "")).statusCode).toBe(401);
        expect((await buscar(id)).conteudo.versao).toBe(1);
    });
});
