import { eq } from "drizzle-orm";
import { unzipSync } from "fflate";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { clientes, empresas, orcamentos, orcamentoVersoes, usuarios } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { filaAgendados } from "../../filas/filas";
import { PROCESSADORES_AGENDADOS } from "../../filas/workers";
import { arquivosEnviados } from "../../integracoes/armazenamento/armazenamento.falso";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as PlanoUtil from "../planos/plano.util";
import { JOB_REMOVER_ARQUIVOS } from "./privacidade.jobs";

const SENHA = "senha-de-teste";
const ORCAMENTO = {
    cliente: { nome: "Ana Paula", telefone: "42988880000", email: "", documento: "" },
    itens: [{ descricao: "Pintura", quantidade: 1, unidade: "", valor_unitario_centavos: 10_000 }],
    desconto_centavos: 0,
    pagamento: "Pix",
    validade_dias: 15,
    observacoes: "",
};

let app: FastifyInstance;
let tokenJoao: string;
let tokenMaria: string;
let empresaJoao: string;
let empresaMaria: string;

const chamar = (method: "GET" | "POST", url: string, token: string, payload?: object) => {
    return app.inject({
        method,
        url: `/web${url}`,
        headers: { origin: env.APP_URL },
        cookies: { fechadin_sessao: token },
        payload,
    });
};

const entrar = async (email: string) => {
    const resposta = await chamar("POST", "/login", "", { email, senha: SENHA });

    return { token: resposta.cookies[0]!.value, empresa_id: resposta.json().empresa_id as string };
};

/** Cria um orçamento com o PDF e um logo já guardados. */
const semearArquivos = async (token: string, empresaId: string) => {
    const { id } = (await chamar("POST", "/orcamentos", token, ORCAMENTO)).json();
    const chavePdf = await ArmazenamentoUtil.enviarPdfOrcamento(
        empresaId,
        id,
        1,
        "a4",
        Buffer.from(`pdf-${empresaId}`),
    );
    const chaveCelular = await ArmazenamentoUtil.enviarPdfOrcamento(
        empresaId,
        id,
        1,
        "celular",
        Buffer.from(`celular-${empresaId}`),
    );

    await db
        .update(orcamentoVersoes)
        .set({ pdf_chave: chavePdf, pdf_celular_chave: chaveCelular })
        .where(eq(orcamentoVersoes.orcamento_id, id));
    await ArmazenamentoUtil.enviarLogo(empresaId, Buffer.from(`logo-${empresaId}`));
};

const excluir = (token: string, senha = SENHA) => chamar("POST", "/privacidade/excluir-conta", token, { senha });

const listarArquivos = (empresaId: string) => [...arquivosEnviados.keys()].filter((chave) => chave.includes(empresaId));

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    arquivosEnviados.clear();
    await semearFuncionalidades();
    await semearPlanos();

    const [, plano] = await PlanoUtil.listarPublicos();

    await cadastrarEmpresa({ plano_id: plano!.id });
    await cadastrarEmpresa({ plano_id: plano!.id, email: "maria@empresa.test", whatsapp: "42988887777" });

    ({ token: tokenJoao, empresa_id: empresaJoao } = await entrar("joao@empresa.test"));
    ({ token: tokenMaria, empresa_id: empresaMaria } = await entrar("maria@empresa.test"));

    await semearArquivos(tokenJoao, empresaJoao);
    await semearArquivos(tokenMaria, empresaMaria);
});

afterAll(() => app.close());

describe("exportação", () => {
    it("entrega um ZIP com os dados em JSON e os arquivos, só da própria empresa", async () => {
        const resposta = await chamar("GET", "/privacidade/exportacao", tokenJoao);

        expect(resposta.statusCode).toBe(200);
        expect(resposta.headers["content-type"]).toBe("application/zip");

        const arquivos = unzipSync(resposta.rawPayload);
        const nomes = Object.keys(arquivos);
        const texto = Buffer.from(arquivos["dados.json"]!).toString();
        const dados = JSON.parse(texto);

        expect(nomes).toHaveLength(4);
        expect(Buffer.from(arquivos["orcamentos/orcamento-0001-v1.pdf"]!).toString()).toBe(`pdf-${empresaJoao}`);
        expect(Buffer.from(arquivos["orcamentos/orcamento-0001-v1-celular.pdf"]!).toString()).toBe(
            `celular-${empresaJoao}`,
        );
        expect(nomes.some((nome) => nome.startsWith("arquivos/logo/"))).toBe(true);
        expect(dados).toMatchObject({
            empresa: { id: empresaJoao },
            assinatura: { status: "em_teste" },
            usuarios: [
                {
                    email: "joao@empresa.test",
                    consentimentos: [{ tipo: "termos" }, { tipo: "privacidade" }, { tipo: "cookies" }, { tipo: "dpa" }],
                },
            ],
            clientes: [{ nome: "Ana Paula" }],
            orcamentos: [
                {
                    numero: 1,
                    versoes: [{ pdf_chave: "orcamentos/orcamento-0001-v1.pdf", conteudo: { total_centavos: 10_000 } }],
                },
            ],
        });
        expect(texto).not.toContain(empresaMaria);
        expect(texto).not.toMatch(/senha|"token"|maria@/);
    });

    it("exige sessão e limita os pedidos seguidos", async () => {
        expect((await chamar("GET", "/privacidade/exportacao", "")).statusCode).toBe(401);

        for (let i = 0; i < 5; i++) {
            expect((await chamar("GET", "/privacidade/exportacao", tokenJoao)).statusCode).toBe(200);
        }

        expect((await chamar("GET", "/privacidade/exportacao", tokenJoao)).statusCode).toBe(429);
    });
});

describe("exclusão da conta", () => {
    it("não apaga nada com a senha errada e trava depois de cinco tentativas", async () => {
        for (let i = 0; i < 5; i++) {
            const resposta = await excluir(tokenJoao, "outra-senha");

            expect(resposta.statusCode).toBe(422);
            expect(resposta.json()).toEqual({ errors: ["Senha incorreta."] });
        }

        expect((await excluir(tokenJoao)).statusCode).toBe(429);
        expect(await db.select().from(empresas)).toHaveLength(2);
        expect(await filaAgendados.getJobCounts()).toMatchObject({ delayed: 0, waiting: 0 });
    });

    it("apaga banco e arquivos da empresa, encerra a sessão e não toca na outra", async () => {
        const resposta = await excluir(tokenJoao);

        expect(resposta.statusCode).toBe(204);
        expect((await chamar("GET", "/sessao", tokenJoao)).statusCode).toBe(401);
        expect(await db.select({ id: empresas.id }).from(empresas)).toEqual([{ id: empresaMaria }]);

        for (const tabela of [clientes, orcamentos, usuarios]) {
            expect(await db.select({ empresa_id: tabela.empresa_id }).from(tabela)).toEqual([
                { empresa_id: empresaMaria },
            ]);
        }

        const jobs = await filaAgendados.getJobs(["waiting", "delayed"]);

        expect(jobs.map(({ data, opts }) => [data.empresa_id, opts.delay]).sort()).toEqual([
            [empresaJoao, 0],
            [empresaJoao, 3_600_000],
        ]);

        for (const job of jobs) {
            await PROCESSADORES_AGENDADOS[JOB_REMOVER_ARQUIVOS]!(job);
        }

        expect(listarArquivos(empresaJoao)).toEqual([]);
        expect(listarArquivos(empresaMaria)).toHaveLength(3);
    });

    it("libera o e-mail e o WhatsApp para um cadastro novo", async () => {
        await excluir(tokenJoao);

        const [, plano] = await PlanoUtil.listarPublicos();

        await cadastrarEmpresa({ plano_id: plano!.id });

        expect((await entrar("joao@empresa.test")).empresa_id).not.toBe(empresaJoao);
    });

    it("recusa quem não é o dono", async () => {
        await db.update(usuarios).set({ papel: "membro" }).where(eq(usuarios.empresa_id, empresaJoao));

        expect((await excluir(tokenJoao)).statusCode).toBe(403);
        expect((await chamar("GET", "/privacidade/exportacao", tokenJoao)).statusCode).toBe(403);
    });
});
