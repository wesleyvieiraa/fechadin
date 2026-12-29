import { readFile } from "node:fs/promises";

import { TarefaIa } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { catalogoItens, iaUsos } from "../../db/schema";
import { semearIa } from "../../db/seeds/ia.seed";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { entradasIa, limparIaFalsa, respostasIa } from "../../integracoes/ia/ia.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as PlanoUtil from "../planos/plano.util";
import * as LeituraTabelaUtil from "./leitura-tabela.util";

const EMAIL_JOAO = "joao@empresa.test";
const EMAIL_MARIA = "maria@empresa.test";
const EMAIL_ESSENCIAL = "pedro@empresa.test";
const CSV =
    "Serviço;Un;Custo;Venda\nPintura de parede;metro quadrado;12;R$ 25,00\nTextura;m²;;32\nTextura;m²;;32\nTextura;m²;;40\nTotal;;;\n";
const ABAS = [
    {
        aba: 1,
        nome: [1],
        descricao: [],
        unidade: 2,
        unidade_fixa: "",
        precos: [
            { coluna: 3, rotulo: "Custo" },
            { coluna: 4, rotulo: "Venda" },
        ],
    },
];
const RESPOSTA_PLANILHA = { abas: ABAS, colunas_preco: [], itens: [] };
const PINTURA = { nome: "Pintura de parede", descricao: "", unidade: "m²", preco_centavos: 2500 };

let app: FastifyInstance;
let tokenJoao: string;
let tokenMaria: string;
let tokenEssencial: string;

const chamar = (url: string, token: string, payload: object) => {
    return app.inject({
        method: "POST",
        url: `/web${url}`,
        headers: { origin: env.APP_URL },
        cookies: { fechadin_sessao: token },
        payload,
    });
};

const enviar = (conteudo: Buffer | string, token = tokenJoao) => {
    return app.inject({
        method: "POST",
        url: "/web/catalogo-itens/ler-tabela",
        headers: { origin: env.APP_URL, "content-type": "application/octet-stream" },
        cookies: { fechadin_sessao: token },
        payload: Buffer.from(conteudo),
    });
};

const importar = (itens: object[], token = tokenJoao) => {
    return chamar("/catalogo-itens/importar", token, {
        itens: itens.map((item) => ({ ...PINTURA, preco_atual_centavos: null, ...item })),
    });
};

const listar = () => {
    return db
        .select({ nome: catalogoItens.nome, preco: catalogoItens.preco_centavos, origem: catalogoItens.origem })
        .from(catalogoItens)
        .orderBy(catalogoItens.nome);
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
    const entrar = async (email: string) => {
        return (await chamar("/login", "", { email, senha: "senha-de-teste" })).cookies[0]!.value;
    };

    await cadastrarEmpresa({ plano_id: profissional!.id });
    await cadastrarEmpresa({ plano_id: profissional!.id, nome: "Maria", email: EMAIL_MARIA, whatsapp: "42988887777" });
    await cadastrarEmpresa({ plano_id: essencial!.id, nome: "Pedro", email: EMAIL_ESSENCIAL, whatsapp: "42977776666" });
    tokenJoao = await entrar(EMAIL_JOAO);
    tokenMaria = await entrar(EMAIL_MARIA);
    tokenEssencial = await entrar(EMAIL_ESSENCIAL);
});

afterAll(() => app.close());

describe("lerPreco", () => {
    it.each([
        ["R$ 1.234,56", 123456],
        ["45,9", 4590],
        ["45.90", 4590],
        ["1.200", 120000],
        ["1,200.50", 120050],
        ["25,00 / m²", 2500],
        ["90 reais", 9000],
        ["0,00", null],
        ["-10", null],
        ["60%", null],
        ["50 a 80", null],
        ["a combinar", null],
        ["", null],
    ])("%s", (texto, esperado) => {
        expect(LeituraTabelaUtil.lerPreco(texto)).toBe(esperado);
    });
});

describe("/web/catalogo-itens/ler-tabela", () => {
    it("lê o modelo de planilha preenchido, sem a aba de exemplo", async () => {
        const modelo = await readFile(
            new URL("../../../../frontend/public/modelo-tabela-de-precos.xlsx", import.meta.url),
        );
        const arquivos = unzipSync(modelo);
        const folha = strFromU8(arquivos["xl/worksheets/sheet1.xml"]!);
        const linha = `<row r="2"><c r="A2" t="inlineStr"><is><t>Textura</t></is></c><c r="D2"><v>32.5</v></c></row></sheetData>`;

        arquivos["xl/worksheets/sheet1.xml"] = strToU8(folha.replace("</sheetData>", linha));
        respostasIa.push({
            ...RESPOSTA_PLANILHA,
            abas: [{ ...ABAS[0], descricao: [2], unidade: 3, precos: [{ coluna: 4, rotulo: "Preço" }] }],
        });

        const resposta = await enviar(Buffer.from(zipSync(arquivos)));

        expect(resposta.json()).toMatchObject({
            colunas_preco: ["Preço"],
            itens: [{ nome: "Textura", descricao: "", unidade: "", precos_centavos: [3250] }],
        });
        expect(JSON.stringify(entradasIa)).toContain("[1] Nome | [2] Descrição | [3] Unidade | [4] Preço");
        expect(JSON.stringify(entradasIa)).not.toContain("Pintura de parede");
    });

    it("lê a planilha pelas colunas apontadas e compara com o catálogo, sem gravar", async () => {
        await importar([{ preco_centavos: 2000 }]);
        await importar([{ preco_centavos: 100 }], tokenMaria);
        respostasIa.push(RESPOSTA_PLANILHA);

        const resposta = await enviar(CSV);

        expect(resposta.statusCode).toBe(200);
        expect(resposta.json()).toEqual({
            colunas_preco: ["Custo", "Venda"],
            itens: [
                {
                    nome: "Pintura de parede",
                    descricao: "",
                    unidade: "m²",
                    precos_centavos: [1200, 2500],
                    existente: { nome: "Pintura de parede", preco_centavos: 2000 },
                    repetido: false,
                },
                {
                    nome: "Textura",
                    descricao: "",
                    unidade: "m²",
                    precos_centavos: [null, 3200],
                    existente: null,
                    repetido: false,
                },
                {
                    nome: "Textura",
                    descricao: "",
                    unidade: "m²",
                    precos_centavos: [null, 4000],
                    existente: null,
                    repetido: true,
                },
            ],
        });
        expect(entradasIa[0]).toContain("[1] Serviço | [2] Un | [3] Custo | [4] Venda");
        expect(await listar()).toHaveLength(2);
        expect(await db.select().from(iaUsos).where(eq(iaUsos.tarefa, TarefaIa.IMPORTACAO_CATALOGO))).toHaveLength(1);
    });

    it("lê a foto com os valores que a IA devolve", async () => {
        const foto = await sharp({ create: { width: 40, height: 40, channels: 3, background: "white" } })
            .png()
            .toBuffer();

        respostasIa.push({
            abas: [],
            colunas_preco: ["À vista", "A prazo"],
            itens: [
                { nome: "Painel", descricao: "MDF", unidade: "", precos_reais: [950.5, 0] },
                { nome: "Sem preço", descricao: "", unidade: "", precos_reais: [] },
            ],
        });

        expect((await enviar(foto)).json()).toMatchObject({
            colunas_preco: ["À vista", "A prazo"],
            itens: [{ nome: "Painel", descricao: "MDF", precos_centavos: [95050, null] }],
        });
    });

    it("explica o que não dá para ler", async () => {
        const ler = async (conteudo: Buffer | string) => {
            const resposta = await enviar(conteudo);

            return [resposta.statusCode, resposta.json().errors?.[0]];
        };

        expect(await ler("%PDF-1.7")).toEqual([422, expect.stringContaining("PDF")]);
        expect(await ler(Buffer.from("d0cf11e0a1b1", "hex"))).toEqual([422, expect.stringContaining(".xlsx")]);
        expect(await ler(Buffer.from([0, 1, 2, 3]))).toEqual([422, expect.stringContaining("Não consegui abrir")]);
        expect(await ler("")).toEqual([422, expect.anything()]);
        expect(await ler("\n\n")).toEqual([422, expect.stringContaining("nenhum item")]);
        expect(await ler(CSV)).toEqual([503, expect.anything()]);
    });

    it("só responde a quem tem o catálogo no plano", async () => {
        expect((await enviar(CSV, tokenEssencial)).statusCode).toBe(403);
        expect((await importar([{}], tokenEssencial)).statusCode).toBe(403);
        expect(entradasIa).toHaveLength(0);
    });
});

describe("/web/catalogo-itens/importar", () => {
    it("cria os novos, troca o preço conferido e não repete ao enviar de novo", async () => {
        await importar([{ preco_centavos: 2000 }]);

        const itens = [{ preco_atual_centavos: 2000 }, { nome: "Textura", preco_centavos: 3200 }];

        expect((await importar(itens)).json()).toEqual({ criados: 1, atualizados: 1, iguais: 0, conflitos: [] });
        expect((await importar(itens)).json()).toEqual({ criados: 0, atualizados: 0, iguais: 2, conflitos: [] });
        expect(await listar()).toEqual([
            { nome: "Pintura de parede", preco: 2500, origem: "importacao" },
            { nome: "Textura", preco: 3200, origem: "importacao" },
        ]);
    });

    it("não troca um preço que a pessoa não viu", async () => {
        await importar([{ preco_centavos: 2000 }]);

        const existente = { nome: "Pintura de parede", preco_centavos: 2000 };

        expect((await importar([{ preco_atual_centavos: 1800 }])).json().conflitos).toEqual([
            { posicao: 0, existente },
        ]);
        expect((await importar([{ nome: "pintura de PAREDE", unidade: "M2" }])).json().conflitos).toHaveLength(1);
        expect((await importar([{ nome: "Rodapé" }, { nome: "Rodapé", preco_centavos: 900 }])).json()).toMatchObject({
            criados: 1,
            conflitos: [{ posicao: 1 }],
        });
        expect((await listar())[0]!.preco).toBe(2000);
    });

    it("não mexe no catálogo de outra empresa e recusa item inválido", async () => {
        await importar([{ preco_centavos: 2000 }]);

        expect((await importar([{ preco_atual_centavos: 2000 }], tokenMaria)).json()).toMatchObject({ criados: 1 });
        expect((await listar()).map(({ preco }) => preco).sort()).toEqual([2000, 2500]);
        expect((await importar([])).statusCode).toBe(422);
        expect((await importar([{ nome: "" }])).statusCode).toBe(422);
    });
});
