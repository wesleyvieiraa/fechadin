import {
    type DadosCupom,
    extrairDiaBrasilia,
    obterFimDoDiaBrasilia,
    type PlanoPublico,
    somarDias,
    StatusFatura,
    TipoFatura,
} from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { assinaturas, cupomUsos, empresas, faturas } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { filaPagamentos } from "../../filas/filas";
import { PROCESSADORES_PAGAMENTOS } from "../../filas/workers";
import { assinaturasFalsas, simulacao, simularEvento } from "../../integracoes/pagamentos/pagamentos.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { ENDERECO_COBRANCA } from "../../utils/testes/endereco-cobranca";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as PlanoUtil from "../planos/plano.util";

const SENHA = "senha-de-teste";
const DOCUMENTO = "529.982.247-25";
const HOJE = extrairDiaBrasilia(new Date());

const CUPOM: DadosCupom = {
    codigo: "METADE",
    descricao: "",
    tipo_desconto: "percentual",
    valor_desconto: 50,
    quantidade_faturas: 1,
    valido_ate: "",
    limite_usos: null,
    plano_ids: [],
    ciclo: null,
};

let app: FastifyInstance;
let essencial: PlanoPublico;
let profissional: PlanoPublico;
let token: string;
let empresaId: string;

const chamar = (method: "GET" | "POST", url: string, payload?: object, sessao = token) => {
    return app.inject({
        method,
        url: `/web${url}`,
        headers: { origin: env.APP_URL },
        cookies: { fechadin_sessao: sessao },
        payload,
    });
};

const entrar = async (email: string) => {
    const resposta = await chamar("POST", "/login", { email, senha: SENHA }, "");

    return { token: resposta.cookies[0]!.value, empresa_id: resposta.json().empresa_id as string };
};

const criarCupom = async (dados: Partial<DadosCupom> = {}) => {
    const { cabecalhos } = await criarSessaoAdmin();
    const resposta = await app.inject({
        method: "POST",
        url: "/admin/cupons",
        headers: cabecalhos,
        payload: { ...CUPOM, ...dados },
    });

    expect(resposta.statusCode).toBe(200);

    return resposta.json();
};

const vencerTeste = () => {
    const ontem = obterFimDoDiaBrasilia(somarDias(HOJE, -1));

    return db.update(assinaturas).set({ teste_termina_em: ontem }).where(eq(assinaturas.empresa_id, empresaId));
};

const contratar = (cupom: string, planoId = essencial.id, ciclo = "mensal") => {
    return chamar("POST", "/assinatura/contratar", {
        ...ENDERECO_COBRANCA,
        plano_id: planoId,
        ciclo,
        documento: DOCUMENTO,
        cupom,
    });
};

const consultar = (codigo: string, planoId = essencial.id, ciclo = "mensal") => {
    return chamar("POST", "/assinatura/consultar-cupom", { plano_id: planoId, ciclo, codigo });
};

const pagarPendente = async () => {
    const [pendente] = await db.select().from(faturas).where(eq(faturas.status, StatusFatura.PENDENTE));
    const resposta = await app.inject({
        method: "POST",
        url: "/webhooks/pagamentos/simulado",
        headers: { "x-token-teste": "token-de-teste", "content-type": "application/json" },
        payload: simularEvento(pendente!.provedor_cobranca_id, StatusFatura.PAGA),
    });

    expect(resposta.statusCode).toBe(200);

    for (const job of await filaPagamentos.getJobs(["waiting"])) {
        await PROCESSADORES_PAGAMENTOS[job.name]!(job);
        await job.remove();
    }
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    assinaturasFalsas.clear();
    simulacao.fora_do_ar = false;
    await semearFuncionalidades();
    await semearPlanos();

    const publicos = await PlanoUtil.listarPublicos();

    essencial = publicos[1]!;
    profissional = publicos[2]!;

    await cadastrarEmpresa({ plano_id: essencial.id, cupom: " metade " });
    await cadastrarEmpresa({ plano_id: essencial.id, email: "maria@empresa.test", whatsapp: "42988887777" });

    ({ token, empresa_id: empresaId } = await entrar("joao@empresa.test"));
});

afterAll(() => app.close());

describe("prévia do cupom", () => {
    it("mostra o valor com desconto e sugere o cupom do cadastro", async () => {
        await criarCupom();

        const previa = await consultar("metade");

        expect(previa.statusCode).toBe(200);
        expect(previa.json()).toEqual({
            codigo: "METADE",
            descricao: "50% de desconto na primeira fatura",
            valor_cheio_centavos: essencial.preco_centavos,
            valor_centavos: Math.round(essencial.preco_centavos / 2),
        });
        expect((await chamar("GET", "/assinatura")).json()).toMatchObject({ cupom: null, cupom_sugerido: "METADE" });
    });

    it("explica por que o cupom não serve", async () => {
        await criarCupom({ codigo: "ANUAL", ciclo: "anual" });
        await criarCupom({ codigo: "SOPRO", plano_ids: [profissional.id] });

        expect((await consultar("NAOEXISTE")).json().errors).toEqual(["Cupom não encontrado. Confira o código."]);
        expect((await consultar("ANUAL")).json().errors).toEqual(["Este cupom vale só no plano anual."]);
        expect((await consultar("SOPRO")).json().errors).toEqual([
            `Este cupom não vale para o plano ${essencial.nome}.`,
        ]);
    });

    it("recusa cupom esgotado e cupom já usado pela empresa", async () => {
        const cupom = await criarCupom({ limite_usos: 1 });
        const [maria] = await db.select({ id: empresas.id }).from(empresas).where(eq(empresas.wa_id, "5542988887777"));

        await db.insert(cupomUsos).values({ cupom_id: cupom.id, empresa_id: maria!.id });
        expect((await consultar("METADE")).json().errors).toEqual(["Este cupom já atingiu o limite de usos."]);

        await db.insert(cupomUsos).values({ cupom_id: cupom.id, empresa_id: empresaId });
        expect((await consultar("METADE")).json().errors).toEqual(["Você já usou este cupom."]);
    });
});

describe("contratação com cupom", () => {
    it("dá o desconto na primeira fatura e volta ao preço cheio depois de paga", async () => {
        await criarCupom();
        await vencerTeste();

        const contratada = await contratar("metade");
        const metade = Math.round(essencial.preco_centavos / 2);

        expect(contratada.statusCode).toBe(200);
        expect(contratada.json()).toMatchObject({
            cupom: { codigo: "METADE", faturas_restantes: 1 },
            cupom_sugerido: null,
            faturas_pendentes: [{ tipo: TipoFatura.ASSINATURA, valor_centavos: metade }],
        });

        const [fatura] = await db.select().from(faturas).where(eq(faturas.empresa_id, empresaId));

        expect(fatura).toMatchObject({ desconto_centavos: essencial.preco_centavos - metade });

        await pagarPendente();

        const [assinatura] = await db.select().from(assinaturas).where(eq(assinaturas.empresa_id, empresaId));

        expect(assinatura).toMatchObject({ cupom_id: null, cupom_faturas_restantes: null });
        expect(assinaturasFalsas.get(assinatura!.provedor_assinatura_id!)).toMatchObject({
            valor_centavos: essencial.preco_centavos,
        });
    });

    it("mantém o desconto em todas as faturas quando o cupom não tem limite de faturas", async () => {
        await criarCupom({ tipo_desconto: "valor_fixo", valor_desconto: 1000, quantidade_faturas: null });
        await vencerTeste();

        expect((await contratar("METADE")).statusCode).toBe(200);
        await pagarPendente();

        const [assinatura] = await db.select().from(assinaturas).where(eq(assinaturas.empresa_id, empresaId));

        expect(assinatura!.cupom_id).not.toBeNull();
        expect(assinaturasFalsas.get(assinatura!.provedor_assinatura_id!)).toMatchObject({
            valor_centavos: essencial.preco_centavos - 1000,
        });
    });

    it("não deixa a fatura abaixo do mínimo do provedor", async () => {
        await criarCupom({ valor_desconto: 100 });
        await vencerTeste();

        expect((await contratar("METADE")).json()).toMatchObject({ faturas_pendentes: [{ valor_centavos: 500 }] });
    });

    it("sem cupom, contrata pelo preço cheio e não conta uso", async () => {
        const cupom = await criarCupom();

        await vencerTeste();

        expect((await contratar("")).json()).toMatchObject({
            cupom: null,
            faturas_pendentes: [{ valor_centavos: essencial.preco_centavos }],
        });
        expect(await db.select().from(cupomUsos).where(eq(cupomUsos.cupom_id, cupom.id))).toHaveLength(0);
    });
});
