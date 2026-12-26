import { Worker } from "bullmq";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import { orcamentos, orcamentoVersoes } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { filaPdf } from "../../filas/filas";
import { PROCESSADORES_PDF } from "../../filas/workers";
import { arquivosEnviados } from "../../integracoes/armazenamento/armazenamento.falso";
import { paginasConvertidas } from "../../integracoes/pdf/pdf.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as PlanoUtil from "../planos/plano.util";
import { calcularHash } from "./orcamento-conteudo.util";
import * as OrcamentoPdfUtil from "./orcamento-pdf.util";

const DADOS = {
    cliente: { nome: "Ana <b>Paula</b>", telefone: "(42) 98888-0000", email: "", documento: "" },
    itens: [
        { descricao: "Pintura de parede", quantidade: 35.5, unidade: "m²", valor_unitario_centavos: 2890 },
        { descricao: "Massa corrida", quantidade: 2, unidade: "un", valor_unitario_centavos: 8900 },
    ],
    desconto_centavos: 395,
    pagamento: "50% de sinal e 50% na entrega",
    validade_dias: 15,
    observacoes: "",
};

let app: FastifyInstance;
let tokenGratis: string;
let tokenEssencial: string;

const chamar = (method: "GET" | "POST", url: string, token: string, payload?: object) => {
    return app.inject({
        method,
        url: `/web${url}`,
        headers: { origin: env.APP_URL },
        cookies: { fechadin_sessao: token },
        payload,
    });
};

const criar = (token: string, dados: object = {}) => chamar("POST", "/orcamentos", token, { ...DADOS, ...dados });

const processarFilaPdf = async () => {
    for (const job of await filaPdf.getJobs(["waiting"])) {
        await PROCESSADORES_PDF[job.name]!(job);
        await job.remove();
    }
};

const entrar = async (email: string) => {
    return (await chamar("POST", "/login", "", { email, senha: "senha-de-teste" })).cookies[0]!.value;
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();
    arquivosEnviados.clear();
    paginasConvertidas.length = 0;

    const [gratis, essencial] = await PlanoUtil.listarPublicos();

    await cadastrarEmpresa({ plano_id: gratis!.id });
    await cadastrarEmpresa({
        plano_id: essencial!.id,
        nome: "Maria",
        email: "maria@empresa.test",
        whatsapp: "42988887777",
    });

    tokenGratis = await entrar("joao@empresa.test");
    tokenEssencial = await entrar("maria@empresa.test");
});

afterAll(() => app.close());

describe("criar orçamento", () => {
    it("calcula os totais no servidor, numera por empresa e guarda o hash do conteúdo", async () => {
        const primeiro = await criar(tokenGratis, { total_centavos: 1 });
        const segundo = await criar(tokenGratis);
        const outraEmpresa = await criar(tokenEssencial);

        expect(primeiro.statusCode).toBe(200);
        expect(primeiro.json()).toMatchObject({
            status: "gerado",
            pdf_url: null,
            conteudo: { numero: 1, versao: 1, subtotal_centavos: 120_395, total_centavos: 120_000 },
        });
        expect(segundo.json().conteudo.numero).toBe(2);
        expect(outraEmpresa.json().conteudo.numero).toBe(1);

        for (const versao of await db.select().from(orcamentoVersoes)) {
            expect(calcularHash(versao.conteudo)).toBe(versao.hash);
        }
    });

    it("recusa orçamento sem item, com quantidade zero ou com desconto maior que o total", async () => {
        const semItem = await criar(tokenGratis, { itens: [] });
        const semQuantidade = await criar(tokenGratis, { itens: [{ ...DADOS.itens[0], quantidade: 0 }] });
        const descontoMaior = await criar(tokenGratis, { desconto_centavos: 999_999 });

        expect(semItem.json()).toEqual({ errors: ["Inclua pelo menos um item."] });
        expect(semQuantidade.statusCode).toBe(422);
        expect(descontoMaior.json()).toEqual({ errors: ["O desconto é maior que a soma dos itens."] });
        expect(await db.select().from(orcamentos)).toHaveLength(0);
    });

    it("respeita a cota do dia mesmo com pedidos simultâneos, sem afetar outra empresa", async () => {
        const respostas = await Promise.all([1, 2, 3, 4, 5].map(() => criar(tokenGratis)));
        const numeros = respostas.filter((resposta) => resposta.statusCode === 200).map((resposta) => resposta.json());

        expect(respostas.filter((resposta) => resposta.statusCode === 429)).toHaveLength(2);
        expect(numeros.map((orcamento) => orcamento.conteudo.numero).sort()).toEqual([1, 2, 3]);
        expect((await criar(tokenEssencial)).statusCode).toBe(200);
    });

    it("respeita a cota do mês quando a do dia ainda tem espaço", async () => {
        const { id } = (await criar(tokenGratis)).json();
        const [orcamento] = await db.select().from(orcamentos).where(eq(orcamentos.id, id));
        const antigos = Array.from({ length: 14 }, (_, i) => ({
            ...orcamento!,
            id: crypto.randomUUID(),
            numero: i + 2,
        }));

        await db.insert(orcamentos).values(antigos);

        const resposta = await criar(tokenGratis);

        expect(resposta.statusCode).toBe(429);
    });
});

describe("listar orçamentos", () => {
    const FILTROS = { busca: "", situacao: "todos", direcao: "desc", page: 1, rows: 20 };

    const listar = async (token: string, filtros: object = {}) => {
        return (await chamar("POST", "/orcamentos/list", token, { ...FILTROS, ...filtros })).json();
    };

    it("traz os mais novos primeiro, só os da própria empresa, e pagina", async () => {
        await criar(tokenGratis);
        await criar(tokenGratis, { cliente: { ...DADOS.cliente, nome: "Zélia Araújo" }, itens: [DADOS.itens[0]] });
        await criar(tokenEssencial);

        const pagina = await listar(tokenGratis);

        expect(pagina).toMatchObject({ total: 2, page: 1, rows: 20 });
        expect(pagina.data.map((orcamento: { numero: number }) => orcamento.numero)).toEqual([2, 1]);
        expect(pagina.data[0]).toMatchObject({
            status: "gerado",
            cliente_nome: "Zélia Araújo",
            descricao: "Pintura de parede",
            total_itens: 1,
        });
        expect(await listar(tokenGratis, { page: 2, rows: 1 })).toMatchObject({ total: 2, data: [{ numero: 1 }] });
        expect((await chamar("POST", "/orcamentos/list", "", FILTROS)).statusCode).toBe(401);
    });

    it("busca por cliente, por qualquer item e pelo número, e filtra pela situação", async () => {
        await criar(tokenGratis);
        await criar(tokenGratis, { cliente: { ...DADOS.cliente, nome: "Zélia Araújo" }, itens: [DADOS.itens[0]] });
        await db.update(orcamentos).set({ status: "aprovado" }).where(eq(orcamentos.numero, 2));

        const buscarNumeros = async (filtros: object) => {
            return (await listar(tokenGratis, filtros)).data.map((orcamento: { numero: number }) => orcamento.numero);
        };

        expect(await buscarNumeros({ busca: "zelia" })).toEqual([2]);
        expect(await buscarNumeros({ busca: "massa" })).toEqual([1]);
        expect(await buscarNumeros({ busca: "Nº 0002" })).toEqual([2]);
        expect(await buscarNumeros({ busca: "telhado" })).toEqual([]);
        expect(await buscarNumeros({ situacao: "em_aberto" })).toEqual([1]);
        expect(await buscarNumeros({ situacao: "aprovados" })).toEqual([2]);

        const aprovados = await listar(tokenGratis, { situacao: "aprovados" });

        expect(aprovados.contagem).toEqual({ todos: 2, em_aberto: 1, aprovados: 1, pagos: 0, expirados: 0 });
        expect(aprovados.soma_centavos).toBe(aprovados.data[0].total_centavos);
        expect((await listar(tokenGratis, { busca: "zelia" })).contagem).toMatchObject({ todos: 1, em_aberto: 0 });
        expect(await listar(tokenEssencial)).toMatchObject({ soma_centavos: 0, contagem: { todos: 0 } });
        expect((await chamar("POST", "/orcamentos/list", tokenGratis, { ...FILTROS, situacao: "x" })).statusCode).toBe(
            422,
        );
    });
});

describe("isolamento", () => {
    it("uma empresa não lê o orçamento da outra nem gera o PDF dele", async () => {
        const { id } = (await criar(tokenGratis)).json();
        const [orcamento] = await db.select().from(orcamentos).where(eq(orcamentos.id, id));
        const [versao] = await db.select().from(orcamentoVersoes).where(eq(orcamentoVersoes.orcamento_id, id));
        const outraEmpresaId = (await chamar("GET", "/sessao", tokenEssencial)).json().empresa_id;

        expect(orcamento!.empresa_id).not.toBe(outraEmpresaId);
        expect((await chamar("GET", `/orcamentos/${id}`, tokenGratis)).statusCode).toBe(200);
        expect((await chamar("GET", `/orcamentos/${id}`, tokenEssencial)).statusCode).toBe(404);
        expect((await chamar("GET", `/orcamentos/${id}`, "")).statusCode).toBe(401);
        expect((await chamar("POST", `/orcamentos/${id}/gerar-pdf`, tokenEssencial)).statusCode).toBe(404);

        await OrcamentoPdfUtil.renderizar(outraEmpresaId, versao!.id);
        expect(arquivosEnviados.size).toBe(0);
    });
});

describe("PDF", () => {
    it("guarda na pasta da empresa, com marca d'água só no plano que não a tira", async () => {
        const { id } = (await criar(tokenGratis)).json();
        const { empresa_id } = (await chamar("GET", "/sessao", tokenGratis)).json();

        await processarFilaPdf();

        const pasta = `tenants/${empresa_id}/orcamentos/${id}`;

        expect([...arquivosEnviados.keys()]).toEqual([`${pasta}/v1.pdf`, `${pasta}/v1-celular.pdf`]);
        expect((await chamar("GET", `/orcamentos/${id}`, tokenGratis)).json()).toMatchObject({
            pdf_url: `https://arquivos.test/${pasta}/v1.pdf`,
            pdf_celular_url: `https://arquivos.test/${pasta}/v1-celular.pdf`,
        });

        await criar(tokenEssencial);
        await processarFilaPdf();

        expect(paginasConvertidas.map((html) => html.includes('class="orc-marca-dagua"'))).toEqual([
            true,
            true,
            false,
            false,
        ]);
    });

    it("gera a folha A4 e a de celular com o mesmo conteúdo", async () => {
        await criar(tokenGratis);
        await processarFilaPdf();

        const [a4, celular] = paginasConvertidas as [string, string];

        expect(a4).toContain("size: 210mm 297mm");
        expect(a4).not.toContain("size: 108mm 192mm");
        expect(celular).toContain("size: 108mm 192mm");

        const extrairTexto = (html: string) =>
            html
                .split("</style>")
                .at(-1)!
                .replace(/<[^>]+>/g, " ");

        expect(extrairTexto(celular)).toBe(extrairTexto(a4));
    });

    it("mostra os valores calculados e não interpreta HTML vindo do pedido", async () => {
        await criar(tokenGratis);
        await processarFilaPdf();

        const html = paginasConvertidas[0]!.replaceAll(" ", " ");

        expect(html).toContain("R$ 1.200,00");
        expect(html).toContain("35,5 m² x R$ 28,90");
        expect(html).toContain("Ana &lt;b&gt;Paula&lt;/b&gt;");
        expect(html).not.toContain("<b>");
    });

    it("pedir de novo devolve à fila só o PDF que falhou", async () => {
        const { id } = (await criar(tokenGratis)).json();
        const pedirPdf = () => chamar("POST", `/orcamentos/${id}/gerar-pdf`, tokenGratis);

        expect((await pedirPdf()).statusCode).toBe(200);
        expect(await filaPdf.getJobs(["waiting"])).toHaveLength(1);

        const worker = new Worker(filaPdf.name, null, { connection: redis });
        const job = (await worker.getNextJob("teste"))!;

        job.opts.attempts = 1;
        await job.moveToFailed(new Error("Chromium indisponível"), "teste", false);
        await worker.close();

        expect(await filaPdf.getJobs(["waiting"])).toHaveLength(0);
        expect((await pedirPdf()).statusCode).toBe(200);
        expect(await filaPdf.getJobs(["waiting"])).toHaveLength(1);

        await processarFilaPdf();
        expect((await pedirPdf()).json().pdf_url).toContain("/v1.pdf");
        expect(await filaPdf.getJobs(["waiting"])).toHaveLength(0);
    });

    it("rodar de novo não gera outro arquivo", async () => {
        const { id } = (await criar(tokenGratis)).json();
        const { empresa_id } = (await chamar("GET", "/sessao", tokenGratis)).json();
        const [versao] = await db.select().from(orcamentoVersoes).where(eq(orcamentoVersoes.orcamento_id, id));

        await processarFilaPdf();
        await OrcamentoPdfUtil.renderizar(empresa_id, versao!.id);

        expect(paginasConvertidas).toHaveLength(2);
    });
});
