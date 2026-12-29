import { obterInicioDoMesBrasilia, type TipoEventoOrcamento } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { orcamentoEventos, orcamentos } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as PlanoUtil from "../planos/plano.util";

const AGORA = new Date();
const MES_ANTERIOR = obterInicioDoMesBrasilia(AGORA, -1);
const DOIS_MESES_ATRAS = obterInicioDoMesBrasilia(AGORA, -2);

const ZERADO = {
    total_enviados: 0,
    total_enviados_aprovados: 0,
    taxa_fechamento: null,
    fechado_centavos: 0,
    fechado_mes_anterior_centavos: 0,
};

let app: FastifyInstance;
let sessao: string;
let outraSessao: string;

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
    return (await chamar("POST", "/login", "", { email, senha: "senha-de-teste" })).cookies[0]!.value;
};

/** Os de pagamento não têm o nome de um status. */
type EventoComStatus = Exclude<TipoEventoOrcamento, `pagamento_${string}`>;

/** Orçamento com os eventos nas datas pedidas, gravados direto no banco. */
const criar = async (valorCentavos: number, eventos: [EventoComStatus, Date][]) => {
    const { id } = (
        await chamar("POST", "/orcamentos", sessao, {
            cliente: { nome: "Ana", telefone: "", email: "", documento: "" },
            itens: [{ descricao: "Pintura", quantidade: 1, unidade: "", valor_unitario_centavos: valorCentavos }],
            desconto_centavos: 0,
            pagamento: "Pix",
            validade_dias: 15,
            observacoes: "",
        })
    ).json();

    for (const [tipo, criadoEm] of eventos) {
        await db
            .insert(orcamentoEventos)
            .values({ orcamento_id: id, tipo, versao_hash: "hash", nome: "Ana", criado_em: criadoEm });

        if (tipo !== "alteracao_solicitada") {
            await db.update(orcamentos).set({ status: tipo }).where(eq(orcamentos.id, id));
        }
    }
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();

    const [gratis, essencial] = await PlanoUtil.listarPublicos();

    await cadastrarEmpresa({ plano_id: essencial!.id });
    await cadastrarEmpresa({ plano_id: gratis!.id, email: "outra@empresa.test", whatsapp: "42977776666" });

    sessao = await entrar("joao@empresa.test");
    outraSessao = await entrar("outra@empresa.test");
});

afterAll(() => app.close());

it("começa zerado, sem taxa, e exige sessão", async () => {
    await criar(10_000, []);

    expect((await chamar("GET", "/painel", sessao)).json()).toEqual({ ...ZERADO, tem_link_aprovacao: true });
    expect((await chamar("GET", "/painel", "")).statusCode).toBe(401);
});

it("conta o orçamento no mês do primeiro envio e o valor no mês da aprovação", async () => {
    await criar(10_000, [["enviado", AGORA]]);
    await criar(20_000, [["visualizado", AGORA]]);
    await criar(30_000, [
        ["enviado", AGORA],
        ["enviado", AGORA],
        ["aprovado", AGORA],
    ]);
    await criar(40_000, [
        ["enviado", MES_ANTERIOR],
        ["enviado", AGORA],
        ["aprovado", AGORA],
    ]);
    await criar(50_000, [
        ["enviado", DOIS_MESES_ATRAS],
        ["aprovado", MES_ANTERIOR],
    ]);

    expect((await chamar("GET", "/painel", sessao)).json()).toEqual({
        total_enviados: 3,
        total_enviados_aprovados: 1,
        taxa_fechamento: 33,
        fechado_centavos: 70_000,
        fechado_mes_anterior_centavos: 50_000,
        tem_link_aprovacao: true,
    });
});

it("não soma os orçamentos de outra empresa", async () => {
    await criar(10_000, [
        ["enviado", AGORA],
        ["aprovado", AGORA],
    ]);

    expect((await chamar("GET", "/painel", outraSessao)).json()).toEqual({ ...ZERADO, tem_link_aprovacao: false });
});
