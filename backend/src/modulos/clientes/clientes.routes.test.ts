import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { clientes, orcamentos } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as PlanoUtil from "../planos/plano.util";

const CLIENTE = { nome: "Ana Paula", telefone: "(42) 98888-0000", email: "", documento: "", endereco: "" };
const CONTATO_VAZIO = { telefone: "", email: "", documento: "" };
const CPF = "529.982.247-25";
const ORCAMENTO = {
    itens: [{ descricao: "Pintura", quantidade: 1, unidade: "", valor_unitario_centavos: 10_000 }],
    desconto_centavos: 0,
    pagamento: "Pix",
    validade_dias: 15,
    observacoes: "",
};
const FILTROS = { busca: "", direcao: "asc", page: 1, rows: 20 };

let app: FastifyInstance;
let tokenJoao: string;
let tokenMaria: string;

const chamar = (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, token: string, payload?: object) => {
    return app.inject({
        method,
        url: `/web${url}`,
        headers: { origin: env.APP_URL },
        cookies: { fechadin_sessao: token },
        payload,
    });
};

const entrar = async (email: string) => {
    return (await chamar("POST", "/login", "", { email, senha: "senha-de-teste" })).cookies[0]!.value;
};

const orcar = async (cliente: object, token = tokenJoao) => {
    const resposta = await chamar("POST", "/orcamentos", token, {
        ...ORCAMENTO,
        cliente: { ...CONTATO_VAZIO, ...cliente },
    });

    expect(resposta.statusCode).toBe(200);

    return resposta.json() as { id: string; cliente_id: string };
};

const editarOrcamento = async (orcamentoId: string, cliente: object) => {
    const dados = { ...ORCAMENTO, cliente: { ...CONTATO_VAZIO, ...cliente } };

    return (await chamar("PATCH", `/orcamentos/${orcamentoId}`, tokenJoao, dados)).json();
};

const listar = async (token = tokenJoao, filtros: object = {}) => {
    return (await chamar("POST", "/clientes/list", token, { ...FILTROS, ...filtros })).json();
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();

    const [, plano] = await PlanoUtil.listarPublicos();

    await cadastrarEmpresa({ plano_id: plano!.id });
    await cadastrarEmpresa({ plano_id: plano!.id, email: "maria@empresa.test", whatsapp: "42988887777" });

    tokenJoao = await entrar("joao@empresa.test");
    tokenMaria = await entrar("maria@empresa.test");
});

afterAll(() => app.close());

describe("cliente do orçamento novo", () => {
    it("reconhece pelo telefone, mesmo com outro nome, e completa só o que falta", async () => {
        const primeiro = await orcar({ nome: "Ana Paula", telefone: "42988880000" });
        const segundo = await orcar({
            nome: "Ana",
            telefone: "(42) 98888-0000",
            email: "ana@cliente.test",
            documento: CPF,
        });

        expect(segundo.cliente_id).toBe(primeiro.cliente_id);
        expect((await chamar("GET", `/clientes/${primeiro.cliente_id}`, tokenJoao)).json()).toMatchObject({
            nome: "Ana Paula",
            email: "ana@cliente.test",
            documento: "52998224725",
            total_orcamentos: 2,
        });
    });

    it("reconhece pelo documento quando o telefone não é de ninguém", async () => {
        const primeiro = await orcar({ nome: "Ana Paula", documento: CPF });
        const segundo = await orcar({ nome: "Ana Paula", documento: CPF, telefone: "42988880000" });
        const porTelefone = await orcar({ nome: "Ana", telefone: "42988880000" });

        expect(segundo.cliente_id).toBe(primeiro.cliente_id);
        expect(porTelefone.cliente_id).toBe(primeiro.cliente_id);
    });

    it("sem telefone nem documento, reconhece pelo nome sem diferenciar acento, caixa e espaço", async () => {
        const primeiro = await orcar({ nome: "João  da Silva" });
        const segundo = await orcar({ nome: "joao da silva" });
        const comTelefone = await orcar({ nome: "João da Silva", telefone: "42988880000" });

        expect(segundo.cliente_id).toBe(primeiro.cliente_id);
        expect(comTelefone.cliente_id).not.toBe(primeiro.cliente_id);
    });

    it("pedidos simultâneos do mesmo cliente novo criam um cadastro só, e cada empresa tem o seu", async () => {
        await Promise.all([1, 2, 3].map(() => orcar({ nome: "Ana", telefone: "42988880000" })));
        await orcar({ nome: "Ana", telefone: "42988880000" }, tokenMaria);

        expect(await listar()).toMatchObject({ total: 1, data: [{ total_orcamentos: 3 }] });
        expect(await listar(tokenMaria)).toMatchObject({ total: 1, data: [{ total_orcamentos: 1 }] });
    });
});

describe("cliente do orçamento editado", () => {
    it("mantém o cliente e completa o contato que entrou na versão nova", async () => {
        const { id, cliente_id } = await orcar({ nome: "Ana" });
        const editado = await editarOrcamento(id, { nome: "Ana", telefone: "42988880000" });

        expect(editado.cliente_id).toBe(cliente_id);
        expect(await listar()).toMatchObject({ total: 1, data: [{ telefone: "42988880000" }] });
    });

    it("passa para o dono do telefone e cadastra quem tem outro nome", async () => {
        const dona = await orcar({ nome: "Bia", telefone: "42977770000" });
        const { id } = await orcar({ nome: "Ana" });

        expect((await editarOrcamento(id, { nome: "Ana", telefone: "42977770000" })).cliente_id).toBe(dona.cliente_id);

        const trocado = await editarOrcamento(id, { nome: "Carlos" });

        expect((await chamar("GET", `/clientes/${trocado.cliente_id}`, tokenJoao)).json().nome).toBe("Carlos");
    });

    it("não recria o cliente excluído quando os dados dele não mudam", async () => {
        const { id, cliente_id } = await orcar({ nome: "Ana" });

        await chamar("DELETE", `/clientes/${cliente_id}`, tokenJoao);

        expect((await editarOrcamento(id, { nome: "Ana" })).cliente_id).toBeNull();
        expect(await listar()).toMatchObject({ total: 0 });
    });
});

describe("cadastro", () => {
    it("cria, edita e recusa telefone ou documento de outro cliente", async () => {
        const criado = await chamar("POST", "/clientes", tokenJoao, {
            ...CLIENTE,
            documento: CPF,
            endereco: "Rua A, 10",
        });
        const { id } = criado.json();

        expect(criado.json()).toMatchObject({ telefone: "42988880000", endereco: "Rua A, 10", total_orcamentos: 0 });

        const repetido = await chamar("POST", "/clientes", tokenJoao, { ...CLIENTE, nome: "Outra" });
        const mesmoDocumento = { ...CLIENTE, telefone: "", documento: CPF };

        expect(repetido.statusCode).toBe(422);
        expect(repetido.json()).toEqual({ errors: ["Este telefone já é de Ana Paula."] });
        expect((await chamar("POST", "/clientes", tokenJoao, mesmoDocumento)).json().errors).toEqual([
            "Este CPF ou CNPJ já é de Ana Paula.",
        ]);
        expect((await chamar("POST", "/clientes", tokenJoao, { ...CLIENTE, nome: " " })).statusCode).toBe(422);

        const editado = await chamar("PATCH", `/clientes/${id}`, tokenJoao, { ...CLIENTE, nome: "Ana P. Ribeiro" });

        expect(editado.json()).toMatchObject({ nome: "Ana P. Ribeiro", documento: null, endereco: null });
    });

    it("editar não muda o que está escrito no orçamento, e excluir mantém o orçamento", async () => {
        const { id, cliente_id } = await orcar({ nome: "Ana", telefone: "42988880000" });

        await chamar("PATCH", `/clientes/${cliente_id}`, tokenJoao, { ...CLIENTE, nome: "Ana Nova" });

        expect((await chamar("GET", `/orcamentos/${id}`, tokenJoao)).json().conteudo.cliente.nome).toBe("Ana");
        expect((await chamar("DELETE", `/clientes/${cliente_id}`, tokenJoao)).statusCode).toBe(204);
        expect((await chamar("GET", `/orcamentos/${id}`, tokenJoao)).json()).toMatchObject({
            cliente_id: null,
            conteudo: { cliente: { nome: "Ana" } },
        });
        expect((await chamar("GET", `/clientes/${cliente_id}`, tokenJoao)).statusCode).toBe(404);
    });
});

describe("lista", () => {
    it("ordena pelo nome, busca por nome e telefone e soma só o que fechou", async () => {
        const { cliente_id } = await orcar({ nome: "Zélia", telefone: "42988880000" });

        await db.update(orcamentos).set({ status: "aprovado" });
        await orcar({ nome: "Zélia", telefone: "42988880000" });
        await orcar({ nome: "Álvaro 42" });

        const lista = await listar();

        expect(lista.data).toMatchObject([
            { nome: "Álvaro 42", total_orcamentos: 1, fechado_centavos: 0 },
            { nome: "Zélia", total_orcamentos: 2, fechado_centavos: 10_000, total_alteracoes: 0 },
        ]);
        expect(await listar(tokenJoao, { busca: "zelia" })).toMatchObject({ total: 1 });
        expect(await listar(tokenJoao, { busca: "(42) 98888" })).toMatchObject({ total: 1, data: [{ nome: "Zélia" }] });
        expect(await listar(tokenJoao, { busca: "zé 42" })).toMatchObject({ total: 0 });
        expect(await listar(tokenJoao, { page: 2, rows: 1 })).toMatchObject({ total: 2, data: [{ nome: "Zélia" }] });

        const historico = await chamar("POST", "/orcamentos/list", tokenJoao, {
            ...FILTROS,
            situacao: "todos",
            cliente_id,
        });

        expect(historico.json()).toMatchObject({ total: 2, contagem: { todos: 2, aprovados: 1 } });
    });
});

describe("isolamento", () => {
    it("uma empresa não lê, edita, exclui nem filtra pelo cliente da outra", async () => {
        const { cliente_id } = await orcar({ nome: "Ana", telefone: "42988880000" });
        const url = `/clientes/${cliente_id}`;
        const filtros = { ...FILTROS, situacao: "todos", cliente_id };

        expect((await chamar("GET", url, tokenMaria)).statusCode).toBe(404);
        expect((await chamar("PATCH", url, tokenMaria, CLIENTE)).statusCode).toBe(404);
        expect((await chamar("DELETE", url, tokenMaria)).statusCode).toBe(404);
        expect((await chamar("POST", "/orcamentos/list", tokenMaria, filtros)).json()).toMatchObject({ total: 0 });
        expect((await listar(tokenMaria)).total).toBe(0);
        expect((await chamar("GET", url, "")).statusCode).toBe(401);
        expect(await db.select().from(clientes)).toMatchObject([{ nome: "Ana" }]);
    });
});
