import type { DadosPlano, FiltrosPlanos } from "@fechadin/shared";
import { asc, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { db } from "../../db/conexao";
import { auditorias, planos } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";

const PLANO: DadosPlano = {
    nome: "Essencial",
    preco_centavos: 3990,
    orcamentos_por_dia: null,
    orcamentos_por_mes: 60,
    funcionalidades: ["link_aprovacao", "sem_marca_dagua"],
    mais_vendido: false,
};

const FILTROS: FiltrosPlanos = {
    busca: "",
    page: 1,
    rows: 15,
    ordenar_por: "preco",
    direcao: "asc",
    arquivados: false,
};

let app: FastifyInstance;
let cabecalhos: Record<string, string>;
let administradorId: string;

const enviar = (method: "GET" | "POST" | "PATCH", caminho: string, payload?: object) => {
    return app.inject({ method, url: `/admin/planos${caminho}`, headers: cabecalhos, payload });
};

const criarPlano = async (dados: Partial<DadosPlano> = {}) => {
    const resposta = await enviar("POST", "", { ...PLANO, ...dados });

    expect(resposta.statusCode).toBe(200);

    return resposta.json();
};

const listarNomes = async (filtros: Partial<FiltrosPlanos>) => {
    const resposta = await enviar("POST", "/list", { ...FILTROS, ...filtros });

    return resposta.json().data.map((plano: { nome: string }) => plano.nome);
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();

    const sessao = await criarSessaoAdmin();

    cabecalhos = sessao.cabecalhos;
    administradorId = sessao.administrador_id;
});

afterAll(async () => {
    await app.close();
});

describe("acesso aos planos", () => {
    it("responde 401 sem sessão e 403 para o suporte em todas as rotas", async () => {
        const plano = await criarPlano();
        const suporte = await criarSessaoAdmin("Suporte");
        const chamadas = [
            ["POST", "/list", FILTROS],
            ["GET", `/${plano.id}`],
            ["POST", "", PLANO],
            ["PATCH", `/${plano.id}`, PLANO],
            ["POST", `/${plano.id}/arquivar`],
            ["POST", `/${plano.id}/desarquivar`],
        ] as const;

        for (const [metodo, caminho, payload] of chamadas) {
            cabecalhos = suporte.cabecalhos;
            expect((await enviar(metodo, caminho, payload)).statusCode).toBe(403);

            cabecalhos = { origin: suporte.cabecalhos.origin };
            expect((await enviar(metodo, caminho, payload)).statusCode).toBe(401);
        }
    });
});

describe("criação", () => {
    it("cria o plano na versão 1 e registra a auditoria", async () => {
        const plano = await criarPlano();

        expect(plano).toMatchObject({ nome: "Essencial", arquivado_em: null });
        expect(plano.versoes).toHaveLength(1);
        expect(plano.versao_atual).toMatchObject({
            numero: 1,
            preco_centavos: 3990,
            orcamentos_por_mes: 60,
            funcionalidades: ["link_aprovacao", "sem_marca_dagua"],
        });

        const [registro] = await db.select().from(auditorias);

        expect(registro).toMatchObject({
            administrador_id: administradorId,
            acao: "criar",
            entidade_id: plano.id,
            antes: null,
            depois: { nome: "Essencial", versao: 1, preco_centavos: 3990 },
        });
    });

    it("recusa dados inválidos com a mensagem de cada campo", async () => {
        const resposta = await enviar("POST", "", {
            nome: " ",
            preco_centavos: 10.5,
            orcamentos_por_dia: null,
            orcamentos_por_mes: 0,
            funcionalidades: ["inexistente"],
        });

        expect(resposta.statusCode).toBe(422);
        expect(resposta.json().errors).toHaveLength(5);
    });

    it("aceita cota por dia e exige pelo menos um limite", async () => {
        const diario = await criarPlano({ orcamentos_por_dia: 3, orcamentos_por_mes: null });
        const semLimite = await enviar("POST", "", { ...PLANO, nome: "Outro", orcamentos_por_mes: null });

        expect(diario.versao_atual).toMatchObject({ orcamentos_por_dia: 3, orcamentos_por_mes: null });
        expect(semLimite.statusCode).toBe(422);
        expect(semLimite.json().errors).toEqual(["Informe o limite por dia, por mês ou os dois."]);

        const editado = await enviar("PATCH", `/${diario.id}`, {
            ...PLANO,
            orcamentos_por_dia: 5,
            orcamentos_por_mes: null,
        });

        expect(editado.json().versao_atual).toMatchObject({ numero: 2, orcamentos_por_dia: 5 });
    });

    it("recusa nome repetido sem diferenciar maiúsculas e não deixa nada gravado", async () => {
        await criarPlano();

        const resposta = await enviar("POST", "", { ...PLANO, nome: "ESSENCIAL" });

        expect(resposta.statusCode).toBe(422);
        expect(await db.$count(planos)).toBe(1);
        expect(await db.$count(auditorias)).toBe(1);
    });
});

describe("edição", () => {
    it("cria uma versão nova e preserva a anterior", async () => {
        const plano = await criarPlano();
        const resposta = await enviar("PATCH", `/${plano.id}`, {
            ...PLANO,
            preco_centavos: 4990,
            funcionalidades: ["link_aprovacao"],
        });

        expect(resposta.statusCode).toBe(200);

        const { versao_atual, versoes } = resposta.json();

        expect(versao_atual).toMatchObject({ numero: 2, preco_centavos: 4990, funcionalidades: ["link_aprovacao"] });
        expect(versoes[1]).toEqual(plano.versao_atual);

        const registros = await db.select().from(auditorias).orderBy(asc(auditorias.criado_em));

        expect(registros[1]).toMatchObject({
            acao: "editar",
            antes: { versao: 1, preco_centavos: 3990 },
            depois: { versao: 2, preco_centavos: 4990 },
        });
    });

    it("não cria versão quando só o nome ou a ordem dos módulos muda", async () => {
        const plano = await criarPlano();
        const resposta = await enviar("PATCH", `/${plano.id}`, {
            ...PLANO,
            nome: "Essencial Plus",
            funcionalidades: ["sem_marca_dagua", "link_aprovacao"],
        });

        expect(resposta.json().nome).toBe("Essencial Plus");
        expect(resposta.json().versoes).toHaveLength(1);
    });

    it("numera em sequência duas edições simultâneas", async () => {
        const plano = await criarPlano();
        const respostas = await Promise.all([
            enviar("PATCH", `/${plano.id}`, { ...PLANO, preco_centavos: 5000 }),
            enviar("PATCH", `/${plano.id}`, { ...PLANO, preco_centavos: 6000 }),
        ]);

        expect(respostas.map((resposta) => resposta.statusCode)).toEqual([200, 200]);

        const { versoes } = (await enviar("GET", `/${plano.id}`)).json();

        expect(versoes.map((versao: { numero: number }) => versao.numero)).toEqual([3, 2, 1]);
    });

    it("responde 404 para plano inexistente", async () => {
        const caminho = "/019b1f6e-0000-7000-8000-000000000000";

        expect((await enviar("GET", caminho)).statusCode).toBe(404);
        expect((await enviar("PATCH", caminho, PLANO)).statusCode).toBe(404);
    });
});

describe("mais vendido", () => {
    const listarMarcados = async () => {
        const marcados = await db.select({ nome: planos.nome }).from(planos).where(eq(planos.mais_vendido, true));

        return marcados.map(({ nome }) => nome);
    };

    it("passa a marcação para o último plano marcado, na criação e na edição", async () => {
        const essencial = await criarPlano({ mais_vendido: true });

        expect(essencial.mais_vendido).toBe(true);

        await criarPlano({ nome: "Profissional", mais_vendido: true });
        expect(await listarMarcados()).toEqual(["Profissional"]);

        const editado = await enviar("PATCH", `/${essencial.id}`, { ...PLANO, mais_vendido: true });

        expect(editado.json().mais_vendido).toBe(true);
        expect(await listarMarcados()).toEqual(["Essencial"]);
    });

    it("não cria versão ao marcar e desmarcar, e chega às opções do cadastro", async () => {
        const plano = await criarPlano();
        const marcado = await enviar("PATCH", `/${plano.id}`, { ...PLANO, mais_vendido: true });
        const opcoes = await app.inject({ url: "/web/cadastro/opcoes" });

        expect(marcado.json().versoes).toHaveLength(1);
        expect(opcoes.json().planos[0]).toMatchObject({ nome: "Essencial", mais_vendido: true });

        await enviar("PATCH", `/${plano.id}`, PLANO);
        expect(await listarMarcados()).toEqual([]);
    });
});

describe("arquivamento", () => {
    it("tira o plano da lista de ativos e permite voltar", async () => {
        const plano = await criarPlano();

        expect((await enviar("POST", `/${plano.id}/arquivar`)).json().arquivado_em).not.toBeNull();
        expect((await enviar("POST", `/${plano.id}/arquivar`)).statusCode).toBe(422);
        expect(await listarNomes({})).toEqual([]);
        expect(await listarNomes({ arquivados: true })).toEqual(["Essencial"]);

        expect((await enviar("POST", `/${plano.id}/desarquivar`)).json().arquivado_em).toBeNull();
        expect(await listarNomes({})).toEqual(["Essencial"]);
    });
});

describe("listagem e seed", () => {
    it("cria os planos iniciais uma vez só", async () => {
        await semearPlanos();
        await semearPlanos();

        expect(await listarNomes({})).toEqual(["Grátis", "Essencial", "Profissional"]);
    });

    it("ordena, pagina e busca sem diferenciar acentos", async () => {
        await semearPlanos();

        expect(await listarNomes({ ordenar_por: "nome", direcao: "desc" })).toEqual([
            "Profissional",
            "Grátis",
            "Essencial",
        ]);
        expect(await listarNomes({ busca: "gratis" })).toEqual(["Grátis"]);
        expect(await listarNomes({ busca: "%" })).toEqual([]);

        const resposta = await enviar("POST", "/list", { ...FILTROS, page: 2, rows: 2 });

        expect(resposta.json()).toMatchObject({ total: 3, page: 2, rows: 2 });
        expect(resposta.json().data).toHaveLength(1);
        expect(resposta.json().data[0].versao_atual).toMatchObject({ preco_centavos: 7990, orcamentos_por_mes: 200 });
    });

    it("mostra a versão mais nova na lista", async () => {
        const plano = await criarPlano();

        await enviar("PATCH", `/${plano.id}`, { ...PLANO, preco_centavos: 4990 });

        const resposta = await enviar("POST", "/list", FILTROS);

        expect(resposta.json().total).toBe(1);
        expect(resposta.json().data[0].versao_atual).toMatchObject({ numero: 2, preco_centavos: 4990 });
    });
});
