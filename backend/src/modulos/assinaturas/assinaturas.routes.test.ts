import {
    extrairDiaBrasilia,
    obterFimDoDiaBrasilia,
    somarCiclos,
    somarDias,
    StatusFatura,
    TipoFatura,
} from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import { assinaturas, empresas, eventosWebhook, faturas, gatewayLogs, usuarios } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { filaPagamentos } from "../../filas/filas";
import { PROCESSADORES_AGENDADOS, PROCESSADORES_PAGAMENTOS } from "../../filas/workers";
import {
    assinaturasFalsas,
    CARTAO_RECUSADO,
    enderecosFalsos,
    simulacao,
    simularEvento,
} from "../../integracoes/pagamentos/pagamentos.falso";
import * as RegistroGatewayUtil from "../../integracoes/pagamentos/registro-gateway.util";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { ENDERECO_COBRANCA } from "../../utils/testes/endereco-cobranca";
import { limparDados } from "../../utils/testes/limpar-dados";
import { processarFilaSaida } from "../../utils/testes/processar-fila-saida";
import * as PlanoUtil from "../planos/plano.util";
import { JOB_VERIFICAR_ATRASO } from "./assinaturas.jobs";
import * as AtrasoUtil from "./atraso.util";

const SENHA = "senha-de-teste";
const DOCUMENTO = "529.982.247-25";
const HOJE = extrairDiaBrasilia(new Date());
const CARTAO = {
    numero: "4539 6560 4839 2220",
    nome: "JOAO DA SILVA",
    validade: "12/90",
    codigo_seguranca: "123",
    documento: DOCUMENTO,
    telefone: "(42) 99999-1234",
    cep: "84010-000",
    numero_endereco: "10",
};
const ORCAMENTO = {
    cliente: { nome: "Ana Paula", telefone: "", email: "", documento: "" },
    itens: [{ descricao: "Pintura", quantidade: 1, unidade: "", valor_unitario_centavos: 10_000 }],
    desconto_centavos: 0,
    pagamento: "Pix",
    validade_dias: 15,
    observacoes: "",
};

let app: FastifyInstance;
let planos: { gratis: string; essencial: string; profissional: string };
let token: string;
let empresaId: string;

const chamar = (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, payload?: object, sessao = token) => {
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

const buscar = async () => (await chamar("GET", "/assinatura")).json();
const mudar = (mudancas: Partial<typeof assinaturas.$inferInsert>) => {
    return db.update(assinaturas).set(mudancas).where(eq(assinaturas.empresa_id, empresaId));
};
const contratar = (planoId: string, ciclo = "mensal") => {
    return chamar("POST", "/assinatura/contratar", {
        ...ENDERECO_COBRANCA,
        plano_id: planoId,
        ciclo,
        documento: DOCUMENTO,
        cupom: "",
    });
};
const trocar = (planoId: string, ciclo = "mensal") =>
    chamar("POST", "/assinatura/trocar", { plano_id: planoId, ciclo });

const enviarWebhook = (payload: object, cabecalho = "token-de-teste") => {
    return app.inject({
        method: "POST",
        url: "/webhooks/pagamentos/simulado",
        headers: { "x-token-teste": cabecalho, "content-type": "application/json" },
        payload,
    });
};

const processarPagamentos = async () => {
    for (const job of await filaPagamentos.getJobs(["waiting"])) {
        await PROCESSADORES_PAGAMENTOS[job.name]!(job);
        await job.remove();
    }
};

const buscarPendente = async (tipo: TipoFatura) => {
    const pendentes = await db.select().from(faturas).where(eq(faturas.status, StatusFatura.PENDENTE));

    return pendentes.find((fatura) => fatura.tipo === tipo)!;
};

const avisarStatus = async (cobrancaId: string, status: StatusFatura, dia?: string) => {
    const evento = simularEvento(cobrancaId, status, dia);

    expect((await enviarWebhook(evento)).statusCode).toBe(200);
    await processarPagamentos();

    return evento;
};

const pagar = async (tipo: TipoFatura = TipoFatura.ASSINATURA) => {
    return avisarStatus((await buscarPendente(tipo)).provedor_cobranca_id, StatusFatura.PAGA);
};

const verificar = (agora?: Date) => db.transaction((transacao) => AtrasoUtil.verificar(transacao, empresaId, agora));

const daquiA = (dias: number) => new Date(obterFimDoDiaBrasilia(somarDias(HOJE, dias)).getTime() - 60_000);

const buscarAssinatura = async () => {
    const [assinatura] = await db.select().from(assinaturas).where(eq(assinaturas.empresa_id, empresaId));

    return assinatura!;
};
const buscarRecorrencia = async () => assinaturasFalsas.get((await buscarAssinatura()).provedor_assinatura_id!)!;
const pagarNoCartao = async (tipo: TipoFatura, cartao: object = CARTAO, sessao = token) => {
    const { id } = await buscarPendente(tipo);

    return chamar("POST", `/assinatura/faturas/${id}/pagar-com-cartao`, cartao, sessao);
};

/** Assinante com a primeira fatura paga hoje. */
const assinar = async (planoId: string, ciclo = "mensal") => {
    await mudar({ teste_termina_em: daquiA(-1) });

    expect((await contratar(planoId, ciclo)).statusCode).toBe(200);
    await pagar();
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

    const [gratis, essencial, profissional] = await PlanoUtil.listarPublicos();

    planos = { gratis: gratis!.id, essencial: essencial!.id, profissional: profissional!.id };

    await cadastrarEmpresa({ plano_id: planos.essencial });
    await cadastrarEmpresa({ plano_id: planos.essencial, email: "maria@empresa.test", whatsapp: "42988887777" });

    ({ token, empresa_id: empresaId } = await entrar("joao@empresa.test"));
});

afterAll(() => app.close());

describe("contratar", () => {
    it("no teste, vale já e cobra no dia seguinte ao fim dele", async () => {
        const antes = await buscar();
        const diaSeguinte = somarDias(extrairDiaBrasilia(new Date(antes.acesso_ate)), 1);
        const resposta = await contratar(planos.profissional, "anual");

        expect(resposta.json()).toMatchObject({
            status: "em_teste",
            plano: { nome: "Profissional" },
            ciclo: "anual",
            renova: true,
            faturas_pendentes: [{ tipo: "assinatura", valor_centavos: 79_900, vencimento: diaSeguinte }],
        });

        await pagar();

        const depois = await buscar();

        expect(depois).toMatchObject({ status: "ativa", faturas_pendentes: [] });
        expect(extrairDiaBrasilia(new Date(depois.acesso_ate))).toBe(somarDias(somarCiclos(diaSeguinte, "anual"), -1));
    });

    it("no plano gratuito, só entra com o pagamento, e escolher de novo troca a cobrança", async () => {
        const gratis = await PlanoUtil.buscar(db, planos.gratis);

        await mudar({ status: "ativa", teste_termina_em: null, plano_versao_id: gratis.versao_atual.id });
        await contratar(planos.essencial);

        const resposta = await contratar(planos.profissional);

        expect(resposta.json()).toMatchObject({
            plano: { nome: "Grátis" },
            mudanca: { plano_nome: "Profissional", vale_em: null },
            faturas_pendentes: [{ valor_centavos: 7990, vencimento: HOJE }],
        });
        expect([...assinaturasFalsas.values()].filter(({ ativa }) => ativa)).toHaveLength(1);

        await pagar();

        expect(await buscar()).toMatchObject({ status: "ativa", plano: { nome: "Profissional" }, mudanca: null });
    });

    it("recusa plano gratuito, documento vazio ou inválido e quem já está em dia", async () => {
        const semDocumento = {
            ...ENDERECO_COBRANCA,
            plano_id: planos.essencial,
            ciclo: "mensal",
            documento: "",
            cupom: "",
        };

        expect((await contratar(planos.gratis)).statusCode).toBe(422);
        expect((await chamar("POST", "/assinatura/contratar", semDocumento)).statusCode).toBe(422);

        await assinar(planos.essencial);

        expect((await contratar(planos.profissional)).statusCode).toBe(422);
    });

    it("exige o endereço completo, manda ao provedor e não muda o cadastro da empresa", async () => {
        const dados = { plano_id: planos.essencial, ciclo: "mensal", documento: DOCUMENTO, cupom: "" };

        for (const campo of ["cep", "logradouro", "numero", "bairro", "cidade", "uf"]) {
            const incompleto = { ...ENDERECO_COBRANCA, ...dados, [campo]: "" };

            expect((await chamar("POST", "/assinatura/contratar", incompleto)).statusCode, campo).toBe(422);
        }

        await db.update(empresas).set({ cep: "01310100", cidade: "São Paulo" }).where(eq(empresas.id, empresaId));

        expect((await buscar()).endereco_cobranca).toMatchObject({ cep: "01310100", logradouro: null });

        const contratada = await chamar("POST", "/assinatura/contratar", {
            ...ENDERECO_COBRANCA,
            ...dados,
            cep: "84010-000",
        });

        expect(contratada.json().endereco_cobranca).toEqual(ENDERECO_COBRANCA);

        const [assinatura] = await db.select().from(assinaturas).where(eq(assinaturas.empresa_id, empresaId));
        const [empresa] = await db.select().from(empresas).where(eq(empresas.id, empresaId));

        expect(enderecosFalsos.get(assinatura!.provedor_cliente_id!)).toEqual(ENDERECO_COBRANCA);
        expect(empresa).toMatchObject({ cep: "01310100", cidade: "São Paulo", logradouro: null });

        const maria = await entrar("maria@empresa.test");

        expect((await chamar("GET", "/assinatura", undefined, maria.token)).json().endereco_cobranca.cep).toBeNull();
    });

    it("não muda nada com o provedor fora do ar", async () => {
        simulacao.fora_do_ar = true;

        expect((await contratar(planos.profissional)).statusCode).toBe(502);
        expect(await buscar()).toMatchObject({ plano: { nome: "Essencial" }, renova: false, faturas_pendentes: [] });
    });

    it("é só do dono e não mostra nada de outra empresa", async () => {
        await contratar(planos.essencial);

        const maria = await entrar("maria@empresa.test");
        const faturasMaria = await chamar("POST", "/assinatura/faturas/list", { page: 1, rows: 10 }, maria.token);

        expect(faturasMaria.json()).toMatchObject({ total: 0, data: [] });
        expect((await chamar("GET", "/assinatura", undefined, maria.token)).json()).toMatchObject({ renova: false });

        await db.update(usuarios).set({ papel: "membro" }).where(eq(usuarios.empresa_id, empresaId));

        expect((await chamar("GET", "/assinatura")).statusCode).toBe(403);
    });
});

describe("pagamento na plataforma", () => {
    const vencer = () => mudar({ teste_termina_em: daquiA(-1) });

    beforeEach(async () => {
        await redis.del(`limite:cartao:${empresaId}`);
        await vencer();
        await contratar(planos.essencial);
    });

    it("mostra o Pix só da fatura em aberto da própria empresa", async () => {
        const { id, provedor_cobranca_id } = await buscarPendente(TipoFatura.ASSINATURA);
        const maria = await entrar("maria@empresa.test");
        const url = `/assinatura/faturas/${id}/pix`;

        expect((await chamar("GET", url)).json()).toMatchObject({
            codigo: `pix-copia-e-cola-${provedor_cobranca_id}`,
            imagem: expect.stringMatching(/^data:image\/png;base64,/),
        });
        expect((await chamar("GET", url, undefined, maria.token)).statusCode).toBe(404);

        await pagar();

        expect((await chamar("GET", url)).statusCode).toBe(422);
    });

    it("cobra no cartão, libera o plano na hora e usa o cartão nas próximas", async () => {
        const resposta = await pagarNoCartao(TipoFatura.ASSINATURA);

        expect(resposta.json()).toEqual({ situacao: "paga", cartao_salvo: true });
        expect(await buscar()).toMatchObject({
            status: "ativa",
            cartao: { bandeira: "VISA", final: "2220" },
            faturas_pendentes: [],
        });

        const { provedor_cartao_token } = await buscarAssinatura();
        const { cartao_token } = await buscarRecorrencia();

        expect(cartao_token).toMatch(/^tok_/);
        expect(provedor_cartao_token).not.toContain(cartao_token);
        expect(JSON.stringify(await buscarAssinatura())).not.toContain("4539");
    });

    it("não muda nada com o cartão recusado, inválido ou de outra empresa", async () => {
        const maria = await entrar("maria@empresa.test");

        expect((await pagarNoCartao(TipoFatura.ASSINATURA, { ...CARTAO, numero: CARTAO_RECUSADO })).json()).toEqual({
            errors: ["O cartão não foi aceito. Confira os dados ou use outro cartão."],
        });
        expect((await pagarNoCartao(TipoFatura.ASSINATURA, { ...CARTAO, validade: "01/20" })).statusCode).toBe(422);
        expect((await pagarNoCartao(TipoFatura.ASSINATURA, CARTAO, maria.token)).statusCode).toBe(404);
        expect(await buscar()).toMatchObject({ status: "em_teste", cartao: null, faturas_pendentes: [{}] });
    });

    it("paga avulso com o cartão salvo e não salva o cartão digitado num avulso", async () => {
        await pagar();
        await chamar("POST", "/assinatura/comprar-pacote");

        const { id } = await buscarPendente(TipoFatura.PACOTE_EXTRA);
        const urlSalvo = `/assinatura/faturas/${id}/pagar-com-cartao-salvo`;

        expect((await chamar("POST", urlSalvo)).statusCode).toBe(422);
        expect((await pagarNoCartao(TipoFatura.PACOTE_EXTRA)).json()).toEqual({
            situacao: "paga",
            cartao_salvo: false,
        });
        expect(await buscar()).toMatchObject({ cota_extra: 20, cartao: null });

        expect((await chamar("POST", "/assinatura/cartao", CARTAO)).json()).toMatchObject({
            cartao: { final: "2220" },
        });
        await chamar("POST", "/assinatura/comprar-pacote");

        const segunda = await buscarPendente(TipoFatura.PACOTE_EXTRA);
        const paga = await chamar("POST", `/assinatura/faturas/${segunda.id}/pagar-com-cartao-salvo`);

        expect(paga.json()).toEqual({ situacao: "paga", cartao_salvo: false });
        expect(await buscar()).toMatchObject({ cota_extra: 40 });
    });

    it("mantém o cartão quando a recorrência é refeita e volta ao manual ao remover", async () => {
        await pagarNoCartao(TipoFatura.ASSINATURA);

        const { cartao_token } = await buscarRecorrencia();

        await chamar("POST", "/assinatura/cancelar");
        await chamar("POST", "/assinatura/reativar");

        expect(await buscarRecorrencia()).toMatchObject({ ativa: true, cartao_token });
        expect((await chamar("DELETE", "/assinatura/cartao")).json()).toMatchObject({ cartao: null, renova: true });
        expect(await buscarRecorrencia()).toMatchObject({ ativa: true, cartao_token: null });
    });

    it("com fatura vencendo, só aceita o cartão pagando; sem assinatura, não aceita", async () => {
        expect((await chamar("POST", "/assinatura/cartao", CARTAO)).statusCode).toBe(422);

        await chamar("POST", "/assinatura/cancelar");

        expect((await chamar("POST", "/assinatura/cartao", CARTAO)).statusCode).toBe(422);
    });

    it("espera o dia do débito antes de avisar atraso e esquece o cartão ao assinar de novo", async () => {
        await pagarNoCartao(TipoFatura.ASSINATURA);
        await mudar({ periodo_termina_em: daquiA(-1) });

        expect(await verificar()).toBeNull();
        expect(await verificar(daquiA(1))).toBe("em_atraso");

        await contratar(planos.profissional);

        expect(await buscar()).toMatchObject({ cartao: null });
        expect(await buscarRecorrencia()).toMatchObject({ cartao_token: null });
    });

    it("limita as tentativas de cartão por empresa", async () => {
        const recusado = { ...CARTAO, numero: CARTAO_RECUSADO };
        const status: number[] = [];

        for (let i = 0; i < 9; i++) {
            status.push((await pagarNoCartao(TipoFatura.ASSINATURA, recusado)).statusCode);
        }

        expect(status).toEqual([...Array<number>(8).fill(422), 429]);
    });
});

describe("webhook de pagamento", () => {
    it("recusa token errado e ignora aviso que não é de cobrança", async () => {
        expect((await enviarWebhook({}, "outro")).statusCode).toBe(401);
        expect((await enviarWebhook({ event: "OUTRO" })).statusCode).toBe(200);
        expect(await db.select().from(eventosWebhook)).toHaveLength(0);

        await RegistroGatewayUtil.aguardarPendentes();

        const descartados = await db.select().from(gatewayLogs).orderBy(gatewayLogs.id);

        expect(descartados).toMatchObject([
            { operacao: "receber_aviso", status_http: 401, erro: "token_invalido", recebido: null },
            { operacao: "receber_aviso", status_http: 200, recebido: { event: "OUTRO" } },
        ]);
    });

    it("aplica o pagamento uma vez, com aviso repetido ou fora de ordem", async () => {
        await assinar(planos.essencial);

        const { acesso_ate } = await buscar();
        const [fatura] = await db.select().from(faturas).where(eq(faturas.status, StatusFatura.PAGA));
        const evento = await avisarStatus(fatura!.provedor_cobranca_id, StatusFatura.PAGA);

        await enviarWebhook(evento);
        await processarPagamentos();
        await avisarStatus(fatura!.provedor_cobranca_id, StatusFatura.PENDENTE);

        expect(await buscar()).toMatchObject({ status: "ativa", acesso_ate });
        expect(await db.select().from(eventosWebhook)).toHaveLength(3);
    });

    it("grava a fatura nova da recorrência e ignora cobrança de outra origem", async () => {
        await assinar(planos.essencial);

        const [{ provedor_assinatura_id }] = (await db
            .select()
            .from(assinaturas)
            .where(eq(assinaturas.empresa_id, empresaId))) as [typeof assinaturas.$inferSelect];
        const cobranca = {
            id: "pay_novo",
            assinatura_id: provedor_assinatura_id,
            referencia: empresaId,
            status: "pendente",
            valor_centavos: 3990,
            vencimento: somarCiclos(HOJE, "mensal"),
            pago_em: null,
            url_pagamento: "http://localhost/pagar/novo",
        };

        await enviarWebhook({ evento_id: "evt_a", cobranca });
        await enviarWebhook({ evento_id: "evt_b", cobranca: { ...cobranca, id: "pay_x", assinatura_id: "sub_x" } });
        await enviarWebhook({ evento_id: "evt_c", cobranca: { ...cobranca, id: "pay_y", referencia: "nada" } });
        await processarPagamentos();

        expect((await buscar()).faturas_pendentes).toMatchObject([{ descricao: "Plano Essencial mensal" }]);
        expect(await db.select().from(faturas)).toHaveLength(2);
    });

    it("tira o acesso quando a fatura do período é estornada", async () => {
        await assinar(planos.essencial);

        const [fatura] = await db.select().from(faturas).where(eq(faturas.status, StatusFatura.PAGA));

        await avisarStatus(fatura!.provedor_cobranca_id, StatusFatura.ESTORNADA);

        expect(await verificar()).toBe("em_atraso");
    });
});

describe("atraso e bloqueio", () => {
    it("avisa, bloqueia depois da tolerância, e o pagamento desbloqueia", async () => {
        expect((await chamar("POST", "/orcamentos", ORCAMENTO)).statusCode).toBe(200);

        await mudar({ teste_termina_em: daquiA(-1) });
        await PROCESSADORES_AGENDADOS[JOB_VERIFICAR_ATRASO]!({} as never);

        const atraso = await processarFilaSaida();

        expect(atraso.mensagens).toMatchObject([{ template: "teste_terminou" }]);
        expect(await buscar()).toMatchObject({ status: "em_atraso" });
        expect((await chamar("POST", "/orcamentos", ORCAMENTO)).statusCode).toBe(200);

        await mudar({ teste_termina_em: daquiA(-6) });
        await PROCESSADORES_AGENDADOS[JOB_VERIFICAR_ATRASO]!({} as never);

        const bloqueio = await processarFilaSaida();
        const { data } = (
            await chamar("POST", "/orcamentos/list", {
                busca: "",
                page: 1,
                rows: 10,
                direcao: "desc",
                situacao: "todos",
            })
        ).json();

        expect(bloqueio.mensagens).toMatchObject([{ template: "assinatura_bloqueada" }]);
        expect(data).toHaveLength(2);
        expect((await chamar("POST", "/orcamentos", ORCAMENTO)).statusCode).toBe(403);
        expect((await chamar("PATCH", `/orcamentos/${data[0].id}`, ORCAMENTO)).statusCode).toBe(403);
        expect((await chamar("GET", `/orcamentos/${data[0].id}`)).statusCode).toBe(200);

        await contratar(planos.essencial);

        expect(await buscar()).toMatchObject({ status: "bloqueada" });

        await pagar();

        expect(await buscar()).toMatchObject({ status: "ativa" });
        expect((await chamar("POST", "/orcamentos", ORCAMENTO)).statusCode).toBe(200);
    });

    it("não repete o aviso e não mexe em quem está em dia", async () => {
        await mudar({ teste_termina_em: daquiA(-1) });

        expect(await verificar()).toBe("em_atraso");
        expect(await verificar()).toBeNull();

        await contratar(planos.essencial);
        await pagar();

        expect(await AtrasoUtil.listarVencidas()).toEqual([]);
        expect(await verificar()).toBeNull();
    });

    it("encerra a cobrança sem pagamento e ainda aceita quem paga depois", async () => {
        await mudar({ teste_termina_em: daquiA(-1) });
        await contratar(planos.essencial);

        const { provedor_cobranca_id } = await buscarPendente(TipoFatura.ASSINATURA);

        expect(await verificar(daquiA(6))).toBe("bloqueada");
        expect(await buscar()).toMatchObject({ status: "bloqueada", renova: false, faturas_pendentes: [] });
        expect([...assinaturasFalsas.values()].some(({ ativa }) => ativa)).toBe(false);

        await avisarStatus(provedor_cobranca_id, StatusFatura.PAGA, HOJE);

        expect(await buscar()).toMatchObject({ status: "ativa", plano: { nome: "Essencial" }, renova: false });
    });

    it("deixa o admin esticar o teste que já terminou", async () => {
        await mudar({ status: "bloqueada", teste_termina_em: daquiA(-10) });

        const { alterarPrazoTeste } = await import("./assinatura.util");
        const esticar = () =>
            db.transaction((transacao) => alterarPrazoTeste(transacao, empresaId, { ultimo_dia: somarDias(HOJE, 3) }));

        await esticar();

        expect(await buscar()).toMatchObject({ status: "em_teste" });

        await contratar(planos.essencial);

        await expect(esticar()).rejects.toMatchObject({ status: 422 });
    });
});

describe("troca de plano", () => {
    it("plano maior cobra a diferença e só vale depois de paga", async () => {
        await assinar(planos.essencial);

        const simulacaoTroca = await chamar("POST", "/assinatura/simular-troca", {
            plano_id: planos.profissional,
            ciclo: "mensal",
        });

        // Trocar no primeiro dia paga o ciclo inteiro da diferença.
        expect(simulacaoTroca.json()).toMatchObject({ imediata: true, valor_centavos: 4000 });

        const { url_pagamento } = (await trocar(planos.profissional)).json();

        expect(url_pagamento).toContain("/pagar/");
        expect(await buscar()).toMatchObject({ plano: { nome: "Essencial" } });

        await pagar(TipoFatura.TROCA_PLANO);

        expect(await buscar()).toMatchObject({ plano: { nome: "Profissional" }, renova: true });
        expect([...assinaturasFalsas.values()].find(({ ativa }) => ativa)).toMatchObject({ valor_centavos: 7990 });
    });

    it("plano menor espera o fim do período, e escolher o atual desfaz", async () => {
        await assinar(planos.profissional);

        expect((await trocar(planos.essencial)).json()).toEqual({ url_pagamento: null });
        expect(await buscar()).toMatchObject({
            plano: { nome: "Profissional" },
            mudanca: { plano_nome: "Essencial" },
        });

        await trocar(planos.profissional);

        expect(await buscar()).toMatchObject({ mudanca: null });

        await trocar(planos.essencial);
        await verificar(daquiA(32));

        expect(await buscar()).toMatchObject({ plano: { nome: "Essencial" }, mudanca: null });
    });

    it("do mensal para o anual, desconta o mês e recomeça o período", async () => {
        await assinar(planos.essencial);
        await trocar(planos.essencial, "anual");

        expect(await buscarPendente(TipoFatura.TROCA_PLANO)).toMatchObject({ valor_centavos: 39_900 - 3990 });

        await pagar(TipoFatura.TROCA_PLANO);

        const depois = await buscar();
        const proximoVencimento = somarCiclos(HOJE, "anual");

        expect(depois).toMatchObject({ ciclo: "anual", faturas_pendentes: [{ vencimento: proximoVencimento }] });
        expect(extrairDiaBrasilia(new Date(depois.acesso_ate))).toBe(somarDias(proximoVencimento, -1));
    });

    it("de quem pagou ainda no teste, não cobra nem tira os dias grátis", async () => {
        const inicioPago = somarDias(extrairDiaBrasilia(new Date((await buscar()).acesso_ate)), 1);

        await contratar(planos.essencial);
        await pagar();
        await trocar(planos.profissional);

        expect(await buscarPendente(TipoFatura.TROCA_PLANO)).toMatchObject({ valor_centavos: 4000 });

        await trocar(planos.profissional, "anual");

        expect(await buscarPendente(TipoFatura.TROCA_PLANO)).toMatchObject({ valor_centavos: 79_900 - 3990 });

        await pagar(TipoFatura.TROCA_PLANO);

        expect((await buscar()).faturas_pendentes).toMatchObject([{ vencimento: somarCiclos(inicioPago, "anual") }]);
    });

    it("só uma troca fica em aberto, e diferença abaixo do mínimo não é cobrada", async () => {
        await assinar(planos.essencial);
        await trocar(planos.profissional);
        await trocar(planos.profissional, "anual");

        expect((await buscar()).faturas_pendentes).toMatchObject([{ tipo: "troca_plano" }]);

        await mudar({ periodo_termina_em: daquiA(0) });

        expect((await trocar(planos.profissional)).json()).toEqual({ url_pagamento: null });
        expect(await buscar()).toMatchObject({ plano: { nome: "Profissional" }, faturas_pendentes: [] });
    });
});

describe("cancelar e reativar", () => {
    it("usa até o fim do período e depois passa para o gratuito", async () => {
        await assinar(planos.essencial);

        expect((await chamar("POST", "/assinatura/cancelar")).json()).toMatchObject({
            status: "ativa",
            plano: { nome: "Essencial" },
            renova: false,
        });
        expect((await trocar(planos.profissional)).statusCode).toBe(422);
        expect(await verificar(daquiA(40))).toBeNull();
        expect(await buscar()).toMatchObject({ status: "ativa", plano: { nome: "Grátis" }, acesso_ate: null });
    });

    it("reativa sem cobrar antes da hora", async () => {
        await assinar(planos.essencial);
        await chamar("POST", "/assinatura/cancelar");

        expect((await chamar("POST", "/assinatura/reativar")).json()).toMatchObject({
            cancelada_em: null,
            renova: true,
            faturas_pendentes: [{ vencimento: somarCiclos(HOJE, "mensal") }],
        });
        expect((await chamar("POST", "/assinatura/reativar")).statusCode).toBe(422);
    });

    it("no teste só desfaz a contratação, e bloqueado vai direto para o gratuito", async () => {
        expect((await chamar("POST", "/assinatura/cancelar")).statusCode).toBe(422);

        await contratar(planos.essencial);

        expect((await chamar("POST", "/assinatura/cancelar")).json()).toMatchObject({
            status: "em_teste",
            renova: false,
            faturas_pendentes: [],
        });

        await mudar({ status: "bloqueada", teste_termina_em: daquiA(-10) });

        expect((await chamar("POST", "/assinatura/cancelar")).json()).toMatchObject({
            status: "ativa",
            plano: { nome: "Grátis" },
        });
    });
});

describe("pacote extra", () => {
    it("soma 20 orçamentos, gastos só depois da cota do mês", async () => {
        expect((await chamar("POST", "/assinatura/comprar-pacote")).statusCode).toBe(422);

        await assinar(planos.essencial);

        const primeira = (await chamar("POST", "/assinatura/comprar-pacote")).json();

        expect((await chamar("POST", "/assinatura/comprar-pacote")).json()).toEqual(primeira);

        await pagar(TipoFatura.PACOTE_EXTRA);
        await chamar("POST", "/orcamentos", ORCAMENTO);

        expect(await buscar()).toMatchObject({ cota_extra: 20, uso: { mes: 1 } });

        // Plano com cota menor que o uso: o próximo orçamento sai dos extras.
        const plano = await PlanoUtil.buscar(db, planos.essencial);
        const { versao_atual } = await db.transaction(async (transacao) => {
            const { depois } = await PlanoUtil.editar(transacao, planos.essencial, {
                ...plano.versao_atual,
                nome: plano.nome,
                mais_vendido: plano.mais_vendido,
                orcamentos_por_mes: 1,
            });

            return depois;
        });

        await mudar({ plano_versao_id: versao_atual.id });

        expect((await chamar("POST", "/orcamentos", ORCAMENTO)).statusCode).toBe(200);
        expect(await buscar()).toMatchObject({ cota_extra: 19 });

        await mudar({ cota_extra: 0 });

        expect((await chamar("POST", "/orcamentos", ORCAMENTO)).statusCode).toBe(429);
    });
});

describe("conta excluída", () => {
    it("encerra a cobrança no provedor e guarda a fatura sem a empresa", async () => {
        await assinar(planos.essencial);

        expect((await chamar("POST", "/privacidade/excluir-conta", { senha: SENHA })).statusCode).toBe(204);

        await processarPagamentos();

        expect(await db.select().from(empresas).where(eq(empresas.id, empresaId))).toEqual([]);
        expect(await db.select().from(faturas)).toMatchObject([{ empresa_id: null, status: "paga" }]);
        expect([...assinaturasFalsas.values()].some(({ ativa }) => ativa)).toBe(false);
    });
});
