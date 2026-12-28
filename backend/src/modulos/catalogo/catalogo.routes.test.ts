import { ChaveFuncionalidade, StatusOrcamento } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { catalogoItens, empresas, orcamentoItensIndice, orcamentos } from "../../db/schema";
import { semearIa } from "../../db/seeds/ia.seed";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { filaIa } from "../../filas/filas";
import { embeddingsFalsos, limparIaFalsa, textosIndexados } from "../../integracoes/ia/ia.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import { processarConversa } from "../../utils/testes/processar-conversa";
import * as PlanoUtil from "../planos/plano.util";
import * as BuscaPrecoUtil from "./busca-preco.util";
import * as CatalogoJobs from "./catalogo.jobs";

const PINTURA = { nome: "Pintura de parede", descricao: "", unidade: "m²", preco_centavos: 2500 };
const FILTROS = { busca: "", direcao: "asc", page: 1, rows: 20 };
const EMAIL_MARIA = "maria@empresa.test";
const EMAIL_ESSENCIAL = "pedro@empresa.test";

let app: FastifyInstance;
let tokenJoao: string;
let tokenMaria: string;
let tokenEssencial: string;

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

const criar = async (dados: object = {}, token = tokenJoao) => {
    return chamar("POST", "/catalogo-itens", token, { ...PINTURA, ...dados });
};

const listar = async (token = tokenJoao, filtros: object = {}) => {
    return (await chamar("POST", "/catalogo-itens/list", token, { ...FILTROS, ...filtros })).json();
};

const obterEmpresa = async (token: string) => (await chamar("GET", "/sessao", token)).json().empresa_id as string;

const orcar = async (itens: object[], token = tokenJoao) => {
    const resposta = await chamar("POST", "/orcamentos", token, {
        cliente: { nome: "Ana", telefone: "", email: "", documento: "" },
        itens: itens.map((item) => ({ quantidade: 1, unidade: "", ...item })),
        desconto_centavos: 0,
        pagamento: "Pix",
        validade_dias: 15,
        observacoes: "",
    });

    return resposta.json().id as string;
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();
    await semearIa();
    limparIaFalsa();

    const [, essencial, profissional] = await PlanoUtil.listarPublicos();

    await cadastrarEmpresa({ plano_id: profissional!.id });
    await cadastrarEmpresa({
        plano_id: profissional!.id,
        nome: "Maria",
        email: EMAIL_MARIA,
        whatsapp: "42988887777",
    });
    await cadastrarEmpresa({
        plano_id: essencial!.id,
        nome: "Pedro",
        email: EMAIL_ESSENCIAL,
        whatsapp: "42977776666",
    });
    tokenJoao = await entrar("joao@empresa.test");
    tokenMaria = await entrar(EMAIL_MARIA);
    tokenEssencial = await entrar(EMAIL_ESSENCIAL);
});

afterAll(() => app.close());

describe("/web/catalogo-itens", () => {
    it("cria, lista, busca, edita e exclui", async () => {
        const item = (await criar()).json();

        expect(item).toMatchObject({ ...PINTURA, origem: "tela" });
        await criar({ nome: "Ação de limpeza", unidade: "dia" });

        expect((await listar()).data.map(({ nome }: { nome: string }) => nome)).toEqual([
            "Ação de limpeza",
            "Pintura de parede",
        ]);
        expect((await listar(tokenJoao, { busca: "acao" })).total).toBe(1);

        const editado = await chamar("PATCH", `/catalogo-itens/${item.id}`, tokenJoao, {
            ...PINTURA,
            preco_centavos: 3000,
        });

        expect(editado.json()).toMatchObject({ preco_centavos: 3000 });
        expect((await chamar("DELETE", `/catalogo-itens/${item.id}`, tokenJoao)).statusCode).toBe(204);
        expect((await listar()).total).toBe(1);
    });

    it("recusa campo inválido e item repetido, mas aceita o mesmo nome em outra unidade", async () => {
        await criar();

        expect((await criar({ nome: " " })).statusCode).toBe(422);
        expect((await criar({ nome: "Outro", preco_centavos: undefined })).statusCode).toBe(422);
        expect((await criar({ nome: "pintura de PAREDE", unidade: "M2" })).statusCode).toBe(422);
        expect((await criar({ unidade: "dia" })).statusCode).toBe(200);
    });

    it("não deixa uma empresa ver nem mudar o item de outra", async () => {
        const { id } = (await criar()).json();

        expect((await listar(tokenMaria)).total).toBe(0);
        expect((await chamar("PATCH", `/catalogo-itens/${id}`, tokenMaria, PINTURA)).statusCode).toBe(404);
        expect((await chamar("DELETE", `/catalogo-itens/${id}`, tokenMaria)).statusCode).toBe(404);
        expect((await criar({}, tokenMaria)).statusCode).toBe(200);
        expect((await listar()).data[0].id).toBe(id);
    });

    it("responde 403 com a funcionalidade no plano sem o catálogo", async () => {
        const { id } = (await criar()).json();
        const respostas = await Promise.all([
            criar({}, tokenEssencial),
            chamar("POST", "/catalogo-itens/list", tokenEssencial, FILTROS),
            chamar("PATCH", `/catalogo-itens/${id}`, tokenEssencial, PINTURA),
            chamar("DELETE", `/catalogo-itens/${id}`, tokenEssencial),
        ]);

        expect(respostas.map(({ statusCode }) => statusCode)).toEqual([403, 403, 403, 403]);
        expect(respostas[0]!.json()).toMatchObject({ funcionalidade: ChaveFuncionalidade.CATALOGO_IA });
        expect((await chamar("GET", "/sessao", tokenEssencial)).json().funcionalidades).not.toContain("catalogo_ia");
        expect((await chamar("GET", "/sessao", tokenJoao)).json().funcionalidades).toContain("catalogo_ia");
    });
});

describe("embeddings", () => {
    it("gera ao criar, refaz quando o nome muda e não quando só o preço muda", async () => {
        embeddingsFalsos.gerar = () => [1];

        const { id } = (await criar()).json();

        await processarConversa();
        expect(textosIndexados).toEqual(["Pintura de parede"]);

        await chamar("PATCH", `/catalogo-itens/${id}`, tokenJoao, { ...PINTURA, preco_centavos: 1 });
        await processarConversa();
        expect(textosIndexados).toHaveLength(1);

        await chamar("PATCH", `/catalogo-itens/${id}`, tokenJoao, { ...PINTURA, descricao: "Duas demãos" });
        await processarConversa();
        expect(textosIndexados.at(-1)).toBe("Pintura de parede. Duas demãos");
    });

    it("com o provedor fora do ar, o item continua achado pelas palavras e o vetor sai na rodada seguinte", async () => {
        await criar();
        await processarConversa();

        const empresaId = await obterEmpresa(tokenJoao);
        const [candidatos] = await BuscaPrecoUtil.buscar(empresaId, [{ descricao: "pintar paerde", unidade: "m²" }]);

        expect(candidatos).toMatchObject([{ nome: "Pintura de parede", origem: "catalogo" }]);

        embeddingsFalsos.gerar = () => [1];
        await CatalogoJobs.processarAtualizarIndices();
        await processarConversa();

        const [item] = await db.select().from(catalogoItens);

        expect(item!.embedding_modelo).toBe("text-embedding-3-small");
    });
});

describe("BuscaPrecoUtil.buscar", () => {
    it("acha pelo significado o que não tem palavra em comum", async () => {
        embeddingsFalsos.gerar = (texto) => (/roupa|roupeiro/i.test(texto) ? [1, 0] : [0, 1]);
        await criar({ nome: "Guarda-roupa 6 portas", unidade: "un" });
        await criar({ nome: "Pia", unidade: "un" });
        await processarConversa();

        const [candidatos] = await BuscaPrecoUtil.buscar(await obterEmpresa(tokenJoao), [
            { descricao: "Roupeiro", unidade: "" },
        ]);

        expect(candidatos!.map(({ nome }) => nome)).toEqual(["Guarda-roupa 6 portas"]);
    });

    it("usa o orçamento enviado mais novo, deixa o catálogo na frente e não cruza empresas", async () => {
        const antigo = await orcar([{ descricao: "Troca de torneira", valor_unitario_centavos: 5000 }]);
        const novo = await orcar([{ descricao: "Troca de torneira", valor_unitario_centavos: 8000 }]);
        const buscar = async (token: string) => {
            const [candidatos] = await BuscaPrecoUtil.buscar(await obterEmpresa(token), [
                { descricao: "trocar torneira", unidade: "" },
            ]);

            return candidatos!.map(({ origem, preco_centavos }) => [origem, preco_centavos]);
        };

        await processarConversa();
        expect(await buscar(tokenJoao)).toEqual([]);

        await chamar("POST", `/orcamentos/${antigo}/enviar`, tokenJoao);
        await chamar("POST", `/orcamentos/${novo}/enviar`, tokenJoao);
        await processarConversa();

        expect(await buscar(tokenJoao)).toEqual([["orcamento", 8000]]);
        expect(await buscar(tokenMaria)).toEqual([]);

        await criar({ nome: "Troca de torneira", unidade: "", preco_centavos: 9000 });
        expect(await buscar(tokenJoao)).toEqual([["catalogo", 9000]]);
    });

    it("ignora preço de outra unidade", async () => {
        await criar();

        const [emDias, semUnidade] = await BuscaPrecoUtil.buscar(await obterEmpresa(tokenJoao), [
            { descricao: "Pintura", unidade: "dia" },
            { descricao: "Pintura", unidade: "" },
        ]);

        expect(emDias).toEqual([]);
        expect(semUnidade).toHaveLength(1);
    });
});

describe("índice dos orçamentos", () => {
    it("não indexa fora do plano, nem o que não foi enviado, e troca a versão antiga pela nova", async () => {
        const doEssencial = await orcar([{ descricao: "Reparo", valor_unitario_centavos: 100 }], tokenEssencial);
        const doJoao = await orcar([{ descricao: "Reparo", valor_unitario_centavos: 100 }]);

        await chamar("POST", `/orcamentos/${doEssencial}/enviar`, tokenEssencial);
        await CatalogoJobs.processarAtualizarIndices();
        await processarConversa();
        expect(await db.$count(orcamentoItensIndice)).toBe(0);

        await db.update(orcamentos).set({ status: StatusOrcamento.APROVADO }).where(eq(orcamentos.id, doJoao));
        await CatalogoJobs.processarAtualizarIndices();
        await CatalogoJobs.processarAtualizarIndices();
        await processarConversa();
        expect(await db.$count(orcamentoItensIndice)).toBe(1);
    });

    it("não enfileira nada para a empresa sem o catálogo", async () => {
        await CatalogoJobs.enfileirarIndexacao(await obterEmpresa(tokenEssencial));

        expect(await filaIa.getJobs(["waiting"])).toEqual([]);
    });
});

it("apagar a empresa apaga o catálogo dela", async () => {
    await criar();
    await db.delete(empresas).where(eq(empresas.id, await obterEmpresa(tokenJoao)));

    expect(await db.$count(catalogoItens)).toBe(0);
});
