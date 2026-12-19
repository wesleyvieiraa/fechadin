import { type DadosCupom, extrairDiaBrasilia, type FiltrosCupons, somarDias } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { db } from "../../db/conexao";
import { auditorias, cupomUsos, cupons, usuarios } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as PlanoUtil from "../planos/plano.util";

const HOJE = extrairDiaBrasilia(new Date());

const CUPOM: DadosCupom = {
    codigo: "bemvindo10",
    descricao: "Campanha de boas-vindas",
    tipo_desconto: "percentual",
    valor_desconto: 10,
    quantidade_faturas: 3,
    valido_ate: "",
    limite_usos: null,
    plano_ids: [],
    ciclo: null,
};

const FILTROS: FiltrosCupons = {
    busca: "",
    page: 1,
    rows: 15,
    ordenar_por: "criado_em",
    direcao: "desc",
    situacao: "todas",
};

let app: FastifyInstance;
let cabecalhos: Record<string, string>;

const enviar = (method: "GET" | "POST" | "PATCH" | "DELETE", caminho: string, payload?: object) => {
    return app.inject({ method, url: `/admin/cupons${caminho}`, headers: cabecalhos, payload });
};

const criarCupom = async (dados: Partial<DadosCupom> = {}) => {
    const resposta = await enviar("POST", "", { ...CUPOM, ...dados });

    expect(resposta.statusCode).toBe(200);

    return resposta.json();
};

let empresasCriadas = 0;

const usar = async (cupomId: string) => {
    const [plano] = await PlanoUtil.listarPublicos();

    empresasCriadas += 1;

    const usuarioId = await cadastrarEmpresa({
        plano_id: plano!.id,
        email: `empresa${empresasCriadas}@empresa.test`,
        whatsapp: `4298888${String(empresasCriadas).padStart(4, "0")}`,
    });
    const [usuario] = await db
        .select({ empresa_id: usuarios.empresa_id })
        .from(usuarios)
        .where(eq(usuarios.id, usuarioId));

    await db.insert(cupomUsos).values({ cupom_id: cupomId, empresa_id: usuario!.empresa_id });
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();

    ({ cabecalhos } = await criarSessaoAdmin());
});

afterAll(async () => {
    await app.close();
});

describe("acesso aos cupons", () => {
    it("deixa o suporte só consultar e exige sessão", async () => {
        const cupom = await criarCupom();
        const suporte = await criarSessaoAdmin("Suporte");

        cabecalhos = suporte.cabecalhos;
        expect((await enviar("POST", "/list", FILTROS)).statusCode).toBe(200);
        expect((await enviar("GET", `/${cupom.id}`)).statusCode).toBe(200);

        const escritas = [
            ["POST", "", { ...CUPOM, codigo: "OUTRO" }],
            ["PATCH", `/${cupom.id}`, CUPOM],
            ["POST", `/${cupom.id}/desativar`],
            ["DELETE", `/${cupom.id}`],
        ] as const;

        for (const [metodo, caminho, payload] of escritas) {
            cabecalhos = suporte.cabecalhos;
            expect((await enviar(metodo, caminho, payload)).statusCode).toBe(403);

            cabecalhos = { origin: suporte.cabecalhos.origin };
            expect((await enviar(metodo, caminho, payload)).statusCode).toBe(401);
        }
    });
});

describe("criação e edição", () => {
    it("grava o código em maiúsculas e registra a auditoria", async () => {
        const cupom = await criarCupom();

        expect(cupom).toMatchObject({ codigo: "BEMVINDO10", usos: 0, situacao: "ativo", ativo: true });

        const [registro] = await db.select().from(auditorias).where(eq(auditorias.entidade_id, cupom.id));

        expect(registro).toMatchObject({ acao: "criar", entidade: "cupons" });
    });

    it("recusa código repetido, percentual acima de 100 e plano inexistente", async () => {
        await criarCupom();

        const repetido = await enviar("POST", "", { ...CUPOM, codigo: "BemVindo10" });
        const percentual = await enviar("POST", "", { ...CUPOM, codigo: "MUITO", valor_desconto: 150 });
        const plano = await enviar("POST", "", { ...CUPOM, codigo: "PLANO", plano_ids: [crypto.randomUUID()] });

        expect(repetido.json().errors).toEqual(["Já existe um cupom com esse código."]);
        expect(percentual.json().errors).toEqual(["O percentual vai de 1 a 100."]);
        expect(plano.statusCode).toBe(422);
    });

    it("edita prazo, limite, planos e ciclo sem mexer no desconto", async () => {
        const cupom = await criarCupom();
        const [plano] = await PlanoUtil.listarPublicos();
        const resposta = await enviar("PATCH", `/${cupom.id}`, {
            descricao: "Nova",
            valido_ate: somarDias(HOJE, 10),
            limite_usos: 5,
            plano_ids: [plano!.id],
            ciclo: "anual",
            valor_desconto: 90,
        });

        expect(resposta.statusCode).toBe(200);
        expect(resposta.json()).toMatchObject({
            descricao: "Nova",
            limite_usos: 5,
            plano_ids: [plano!.id],
            ciclo: "anual",
            valor_desconto: 10,
        });
    });
});

describe("situação, ativação e exclusão", () => {
    it("separa ativos, vencidos, esgotados e desativados, com a contagem de cada um", async () => {
        await criarCupom({ codigo: "ATIVO" });
        await criarCupom({ codigo: "VENCIDO", valido_ate: somarDias(HOJE, 5) });
        await db
            .update(cupons)
            .set({ valido_ate: somarDias(HOJE, -1) })
            .where(eq(cupons.codigo, "VENCIDO"));

        const esgotado = await criarCupom({ codigo: "ESGOTADO", limite_usos: 1 });
        const desativado = await criarCupom({ codigo: "DESATIVADO" });

        await usar(esgotado.id);
        expect((await enviar("POST", `/${desativado.id}/desativar`)).statusCode).toBe(200);

        const lista = (await enviar("POST", "/list", { ...FILTROS, ordenar_por: "codigo", direcao: "asc" })).json();

        expect(
            lista.data.map(({ codigo, situacao }: { codigo: string; situacao: string }) => [codigo, situacao]),
        ).toEqual([
            ["ATIVO", "ativo"],
            ["DESATIVADO", "desativado"],
            ["ESGOTADO", "esgotado"],
            ["VENCIDO", "vencido"],
        ]);
        expect(lista.contagens).toEqual({ todas: 4, ativo: 1, vencido: 1, esgotado: 1, desativado: 1 });

        const vencidos = (await enviar("POST", "/list", { ...FILTROS, situacao: "vencido" })).json();

        expect(vencidos.data.map(({ codigo }: { codigo: string }) => codigo)).toEqual(["VENCIDO"]);
    });

    it("exclui só o cupom que ninguém usou", async () => {
        const livre = await criarCupom({ codigo: "LIVRE" });
        const usado = await criarCupom({ codigo: "USADO" });

        await usar(usado.id);

        expect((await enviar("DELETE", `/${livre.id}`)).statusCode).toBe(204);
        expect((await enviar("DELETE", `/${usado.id}`)).json().errors).toEqual([
            "Este cupom já foi usado e não pode ser excluído. Desative-o.",
        ]);

        const usos = (await enviar("POST", `/${usado.id}/usos/list`, { page: 1, rows: 10 })).json();

        expect(usos.total).toBe(1);
        expect(usos.data[0]).toMatchObject({ em_vigor: false });
        expect(usos.data[0].empresa_nome).toBeTruthy();
    });
});
