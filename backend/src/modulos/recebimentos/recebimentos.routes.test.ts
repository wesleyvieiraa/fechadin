import {
    ChaveFuncionalidade,
    type CondicoesCobranca,
    StatusContaPagamento,
    StatusFatura,
    StatusTransferencia,
} from "@fechadin/shared";
import type { Job } from "bullmq";
import { and, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { db } from "../../db/conexao";
import {
    cobrancas,
    configuracoes,
    contasPagamento,
    empresas,
    eventosWebhook,
    transferencias,
    usuarios,
} from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { filaPagamentos } from "../../filas/filas";
import { provedorSubcontas } from "../../integracoes/pagamentos/subcontas.fabrica";
import {
    cobrancasSubcontaFalsas,
    contasFalsas,
    simulacaoSubcontas,
    simularAvisoCobranca,
    transferenciasFalsas,
} from "../../integracoes/pagamentos/subcontas.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import { processarFilaSaida } from "../../utils/testes/processar-fila-saida";
import { processarPagamento } from "../assinaturas/assinaturas.jobs";
import * as PlanoUtil from "../planos/plano.util";
import { repassarTarifa } from "./cobranca.util";
import * as ContaPagamentoUtil from "./conta-pagamento.util";

const SENHA = "senha-de-teste";
const CONTA = {
    nome: "Maria Souza",
    documento: "529.982.247-25",
    data_nascimento: "1990-05-10",
    tipo_empresa: null,
    email: "maria@empresa.test",
    celular: "(42) 98888-7777",
    renda_mensal_centavos: 500_000,
    cep: "84010-000",
    logradouro: "Rua A",
    numero: "10",
    complemento: "",
    bairro: "Centro",
    cidade: "Ponta Grossa",
    uf: "PR",
    aceite: true,
};
const COBRANCA: CondicoesCobranca = {
    etapas: [
        { descricao: "Sinal", tipo: "percentual", valor: 40 },
        { descricao: "Entrega", tipo: "restante", valor: null },
    ],
    metodos: ["pix", "cartao"],
    parcelas: 3,
    taxa_por: "empresa",
};
const ORCAMENTO = {
    cliente: { nome: "Ana Paula", telefone: "", email: "", documento: "52998224725" },
    itens: [{ descricao: "Pintura", quantidade: 1, unidade: "", valor_unitario_centavos: 100_000 }],
    desconto_centavos: 0,
    pagamento: "",
    cobranca: COBRANCA,
    validade_dias: 15,
    observacoes: "",
};
const TRANSFERENCIA = {
    pedido_id: "0193f0c2-6f0a-7000-8000-000000000009",
    valor_centavos: 3_000,
    tipo_chave: "email",
    chave_pix: "maria@empresa.test",
    senha: SENHA,
};

let app: FastifyInstance;
let maria: string;
let outra: string;

const chamar = (method: "GET" | "POST", url: string, sessao: string, payload?: object) => {
    return app.inject({
        method,
        url: `/web${url}`,
        headers: { origin: env.APP_URL },
        cookies: { fechadin_sessao: sessao },
        payload,
    });
};

const chamarPublico = (method: "GET" | "POST", url: string, payload?: object) => {
    return app.inject({
        method,
        url: `/publico/orcamentos/${url}`,
        headers: { origin: env.APP_URL },
        remoteAddress: "203.0.113.7",
        payload,
    });
};

const entrar = async (email: string) => {
    return (await chamar("POST", "/login", "", { email, senha: SENHA })).cookies[0]!.value;
};

const buscarEmpresaId = async (email: string) => {
    const [usuario] = await db.select().from(usuarios).where(eq(usuarios.email, email));

    return usuario!.empresa_id;
};

const ativar = async (sessao = maria) => chamar("POST", "/recebimentos/ativar", sessao, CONTA);

const criarOrcamento = async (dados: object = {}, sessao = maria) => {
    const resposta = await chamar("POST", "/orcamentos", sessao, { ...ORCAMENTO, ...dados });
    const { id, link_publico } = resposta.json();

    return { id: id as string, token: (link_publico as string).split("/o/")[1]! };
};

const criarAprovado = async (dados: object = {}) => {
    const orcamento = await criarOrcamento(dados);

    expect((await chamarPublico("POST", `${orcamento.token}/aprovar`, { nome: "Ana" })).statusCode).toBe(200);

    return orcamento;
};

const buscar = async (id: string, sessao = maria) => (await chamar("GET", `/orcamentos/${id}`, sessao)).json();
const pagar = (token: string, dados: object = {}) => {
    return chamarPublico("POST", `${token}/pagamento`, { metodo: "pix", parcelas: 1, documento: "", ...dados });
};

/** Última cobrança criada no provedor falso. */
const pegarEmitida = () => [...cobrancasSubcontaFalsas.values()].at(-1)!;

const enviarAviso = async (corpo: object, token?: string) => {
    const [conta] = await db.select().from(contasPagamento);

    return app.inject({
        method: "POST",
        url: `/webhooks/pagamentos/subcontas/${conta!.id}`,
        headers: {
            "content-type": "application/json",
            "asaas-access-token": token ?? ContaPagamentoUtil.montarTokenAviso(conta!.id),
        },
        payload: JSON.stringify(corpo),
    });
};

const processarAvisos = async () => {
    for (const job of await filaPagamentos.getJobs(["waiting"])) {
        await processarPagamento(job as Job<{ evento_webhook_id: string }>);
        await job.remove();
    }
};

const receberPagamento = async (status: StatusFatura = StatusFatura.PAGA) => {
    expect((await enviarAviso(simularAvisoCobranca(pegarEmitida().id, status))).statusCode).toBe(200);
    await processarAvisos();
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();
    contasFalsas.clear();
    cobrancasSubcontaFalsas.clear();
    transferenciasFalsas.clear();
    simulacaoSubcontas.fora_do_ar = false;

    const planos = await PlanoUtil.listarPublicos();
    const comLink = planos.find(({ funcionalidades }) => funcionalidades.includes(ChaveFuncionalidade.LINK_PAGAMENTO));

    await cadastrarEmpresa({ plano_id: comLink!.id, email: "maria@empresa.test", whatsapp: "42988887777" });
    await cadastrarEmpresa({ plano_id: comLink!.id, email: "outra@empresa.test", whatsapp: "42977776666" });
    await cadastrarEmpresa({ plano_id: planos[0]!.id });

    maria = await entrar("maria@empresa.test");
    outra = await entrar("outra@empresa.test");
});

afterAll(() => app.close());

describe("conta de recebimento", () => {
    it("abre uma conta por empresa e guarda a credencial cifrada", async () => {
        expect((await chamar("GET", "/recebimentos", maria)).json()).toEqual({
            pode_ativar: true,
            status: null,
            pendencias: [],
            saldo_centavos: null,
        });

        expect((await ativar()).json()).toMatchObject({ status: "aprovada", saldo_centavos: 0 });
        expect((await ativar()).statusCode).toBe(422);

        const [conta] = await db.select().from(contasPagamento);

        expect(contasFalsas.has(conta!.chave_cifrada)).toBe(false);
        expect(contasFalsas.has(ContaPagamentoUtil.obterChave(conta!))).toBe(true);
        expect((await chamar("GET", "/recebimentos", outra)).json().status).toBeNull();
    });

    it("recusa quem não tem o módulo no plano e dados inválidos", async () => {
        expect((await ativar(await entrar("joao@empresa.test"))).statusCode).toBe(403);
        expect((await chamar("POST", "/recebimentos/ativar", maria, { ...CONTA, aceite: false })).statusCode).toBe(422);
        expect((await chamar("GET", "/recebimentos", "")).statusCode).toBe(401);
        expect(contasFalsas.size).toBe(0);
    });

    it("cria uma chave Pix só com avisos de aprovação simultâneos", async () => {
        await ativar();

        const [conta] = await db.update(contasPagamento).set({ status: StatusContaPagamento.PENDENTE }).returning();
        const preparar = vi.spyOn(provedorSubcontas, "prepararPix");

        try {
            await Promise.all([1, 2, 3].map(() => ContaPagamentoUtil.sincronizar(conta!)));

            expect(preparar).toHaveBeenCalledTimes(1);
        } finally {
            preparar.mockRestore();
        }
    });

    it("mostra o que falta e atualiza sozinha quando é aprovada", async () => {
        await ativar();
        await db.update(contasPagamento).set({ status: StatusContaPagamento.PENDENTE });

        const [chave] = [...contasFalsas.keys()];

        contasFalsas.set(chave!, { status: StatusContaPagamento.EM_ANALISE, saldo_centavos: 0 });

        const emAnalise = (await chamar("GET", "/recebimentos", maria)).json();

        expect(emAnalise).toMatchObject({ status: "em_analise", saldo_centavos: null });
        expect(emAnalise.pendencias).toHaveLength(1);

        contasFalsas.set(chave!, { status: StatusContaPagamento.APROVADA, saldo_centavos: 0 });
        await enviarAviso({ evento_id: "evt_conta", assunto: "conta" });
        await processarAvisos();

        expect((await db.select().from(contasPagamento))[0]!.status).toBe("aprovada");
    });
});

describe("pagamento pelo link", () => {
    it("abre a primeira etapa na aprovação, recebe o Pix e avisa a empresa", async () => {
        await ativar();

        const { id, token } = await criarAprovado();

        await processarFilaSaida();

        const { pagamento } = (await chamarPublico("GET", token)).json();

        expect(pagamento).toMatchObject({ etapa_aberta: 1, pede_documento: false, metodos: ["pix", "cartao"] });
        expect(pagamento.etapas).toMatchObject([
            { descricao: "Sinal", valor_centavos: 40_000, status: "pendente" },
            { descricao: "Entrega", valor_centavos: 60_000, status: null },
        ]);

        const iniciado = (await pagar(token)).json();

        expect(iniciado).toMatchObject({ metodo: "pix", total_centavos: 40_000 });
        expect(iniciado.pix.codigo).toContain("pix-copia-e-cola");

        await receberPagamento();

        const orcamento = await buscar(id);
        const { mensagens } = await processarFilaSaida();

        expect(orcamento).toMatchObject({ status: "pago_parcial", pagamento: { proxima_etapa: 2 } });
        expect(orcamento.pagamento.etapas[0]).toMatchObject({ status: "paga", metodo: "pix" });
        expect(mensagens).toHaveLength(1);
        expect(mensagens[0]).toMatchObject({ template: "pagamento_recebido" });
        expect((await pagar(token)).statusCode).toBe(422);
    });

    it("cobra a etapa seguinte quando a empresa manda e fecha como pago", async () => {
        await ativar();

        const { id, token } = await criarAprovado();

        expect((await chamar("POST", `/orcamentos/${id}/cobrar-etapa`, maria)).statusCode).toBe(422);

        await pagar(token);
        await receberPagamento();

        const cobrado = (await chamar("POST", `/orcamentos/${id}/cobrar-etapa`, maria)).json();

        expect(cobrado.pagamento).toMatchObject({ proxima_etapa: null });
        expect((await chamarPublico("GET", token)).json().pagamento.etapa_aberta).toBe(2);

        await pagar(token, { metodo: "cartao", parcelas: 3 });
        expect(pegarEmitida()).toMatchObject({ total_centavos: 60_000, parcelas: 3 });
        await receberPagamento();
        expect((await buscar(id)).status).toBe("pago");
    });

    it("reaproveita a mesma forma e cancela a anterior quando ela muda", async () => {
        await ativar();

        const { token } = await criarAprovado();

        await pagar(token);
        await pagar(token);
        expect(cobrancasSubcontaFalsas.size).toBe(1);

        const primeira = pegarEmitida();

        await pagar(token, { metodo: "cartao", parcelas: 2 });
        expect(cobrancasSubcontaFalsas.get(primeira.id)!.status).toBe(StatusFatura.CANCELADA);
        expect(pegarEmitida()).toMatchObject({ metodo: "cartao", parcelas: 2 });
        expect((await pagar(token, { metodo: "boleto" })).statusCode).toBe(422);
        expect((await pagar(token, { metodo: "cartao", parcelas: 4 })).statusCode).toBe(422);
    });

    it("não troca a forma quando a anterior acabou de ser paga", async () => {
        await ativar();

        const { id, token } = await criarAprovado();

        await pagar(token);
        simularAvisoCobranca(pegarEmitida().id, StatusFatura.PAGA);

        expect((await pagar(token, { metodo: "cartao" })).statusCode).toBe(422);
        expect((await chamarPublico("POST", `${token}/pagamento/conferir`)).json().pagamento.etapas[0].status).toBe(
            "paga",
        );
        expect((await buscar(id)).status).toBe("pago_parcial");
    });

    it("repassa a taxa de cada forma quando ela é do cliente", async () => {
        await ativar();

        const { token } = await criarAprovado({ cobranca: { ...COBRANCA, taxa_por: "cliente" } });
        const opcoes = (await chamarPublico("GET", `${token}/pagamento`)).json() as {
            metodo: string;
            parcelas: number;
            total_centavos: number;
        }[];

        expect(opcoes.map(({ metodo, parcelas, total_centavos }) => [metodo, parcelas, total_centavos])).toEqual([
            ["pix", 1, 40_199],
            ["cartao", 1, 41_284],
            ["cartao", 2, 41_498],
            ["cartao", 3, 41_498],
        ]);

        await pagar(token, { metodo: "cartao", parcelas: 3 });
        expect(pegarEmitida().total_centavos).toBe(41_498);
    });

    it("consulta a taxa ao abrir o link e não repete na escolha", async () => {
        await ativar();

        const { token } = await criarOrcamento({ cobranca: { ...COBRANCA, taxa_por: "cliente" } });
        const consultar = vi.spyOn(provedorSubcontas, "consultarTarifas");

        try {
            await chamarPublico("GET", token);
            await vi.waitFor(() => expect(consultar).toHaveBeenCalledTimes(1));
            await chamarPublico("POST", `${token}/aprovar`, { nome: "Ana" });

            const respostas = await Promise.all([
                chamarPublico("GET", `${token}/pagamento`),
                chamarPublico("GET", `${token}/pagamento`),
            ]);

            expect(respostas.map(({ statusCode }) => statusCode)).toEqual([200, 200]);
            expect(consultar).toHaveBeenCalledTimes(1);
        } finally {
            consultar.mockRestore();
        }
    });

    it("abre o link mesmo sem conseguir consultar a taxa", async () => {
        await ativar();

        const { token } = await criarOrcamento({ cobranca: { ...COBRANCA, taxa_por: "cliente" } });

        simulacaoSubcontas.fora_do_ar = true;

        expect((await chamarPublico("GET", token)).statusCode).toBe(200);
    });

    it("pede o documento de quem paga quando o cadastro não tem", async () => {
        await ativar();

        const { token } = await criarAprovado({ cliente: { ...ORCAMENTO.cliente, documento: "" } });

        expect((await chamarPublico("GET", token)).json().pagamento.pede_documento).toBe(true);
        expect((await pagar(token)).json().errors).toEqual(["Informe o CPF ou CNPJ de quem vai pagar."]);
        expect((await pagar(token, { documento: "529.982.247-25" })).statusCode).toBe(200);
    });

    it("volta o status no estorno e deixa cobrar de novo", async () => {
        await ativar();

        const { id, token } = await criarAprovado();

        await pagar(token);
        await receberPagamento();
        await receberPagamento(StatusFatura.ESTORNADA);

        expect(await buscar(id)).toMatchObject({ status: "aprovado", pagamento: { proxima_etapa: 1 } });

        await chamar("POST", `/orcamentos/${id}/cobrar-etapa`, maria);
        await pagar(token);
        expect(cobrancasSubcontaFalsas.size).toBe(2);
        await receberPagamento();
        expect((await buscar(id)).status).toBe("pago_parcial");
    });

    it("leva a comissão configurada para a cobrança", async () => {
        await ativar();
        await db.update(configuracoes).set({ comissao_link_percentual: 1.5 });

        const { token } = await criarAprovado();

        await pagar(token);
        expect(pegarEmitida().comissao_percentual).toBe(1.5);
    });

    it("sem conta, aprova normalmente e cobra depois de ativar", async () => {
        const { id, token } = await criarAprovado();

        expect((await chamarPublico("GET", token)).json().pagamento).toBeNull();
        expect((await buscar(id)).pagamento.proxima_etapa).toBeNull();
        expect((await chamar("POST", `/orcamentos/${id}/cobrar-etapa`, maria)).statusCode).toBe(422);

        await ativar();
        expect((await chamar("POST", `/orcamentos/${id}/cobrar-etapa`, maria)).statusCode).toBe(200);
    });

    it("com o provedor fora do ar, não perde a etapa nem grava cobrança pela metade", async () => {
        await ativar();

        const { token } = await criarAprovado();

        simulacaoSubcontas.fora_do_ar = true;
        expect((await pagar(token)).statusCode).toBeGreaterThanOrEqual(500);
        simulacaoSubcontas.fora_do_ar = false;
        expect((await pagar(token)).statusCode).toBe(200);
        expect((await db.select().from(cobrancas))[0]!.provedor_cobranca_id).toBe(pegarEmitida().id);
    });

    it("recusa etapa menor que o mínimo", async () => {
        const itens = [{ ...ORCAMENTO.itens[0]!, valor_unitario_centavos: 1_000 }];

        expect((await chamar("POST", "/orcamentos", maria, { ...ORCAMENTO, itens })).statusCode).toBe(422);
    });

    it("uma empresa não cobra nem confere o orçamento de outra", async () => {
        await ativar();
        await ativar(outra);

        const { id } = await criarAprovado();

        expect((await chamar("POST", `/orcamentos/${id}/cobrar-etapa`, outra)).statusCode).toBe(404);
        expect((await chamar("POST", `/orcamentos/${id}/conferir-pagamento`, outra)).statusCode).toBe(404);
    });
});

describe("avisos da conta", () => {
    it("recusa token errado e não repete o efeito do aviso repetido", async () => {
        await ativar();

        const { id, token } = await criarAprovado();

        await pagar(token);
        await processarFilaSaida();

        const aviso = simularAvisoCobranca(pegarEmitida().id, StatusFatura.PAGA);

        expect((await enviarAviso(aviso, "errado")).statusCode).toBe(401);
        expect(await db.$count(eventosWebhook)).toBe(0);

        await enviarAviso(aviso);
        await processarAvisos();
        await enviarAviso(aviso);
        await processarAvisos();

        expect(
            (await buscar(id)).eventos.filter(({ tipo }: { tipo: string }) => tipo === "pagamento_recebido"),
        ).toHaveLength(1);
        expect((await processarFilaSaida()).mensagens).toHaveLength(1);
    });

    it("o aviso de uma conta não mexe na cobrança de outra empresa", async () => {
        await ativar();

        const { id, token } = await criarAprovado();

        await pagar(token);

        const alheia = { ...pegarEmitida(), status: StatusFatura.PAGA };
        const { registrar } = await import("./cobranca.util");

        expect(await registrar({ empresa_id: await buscarEmpresaId("outra@empresa.test") }, alheia)).toBeNull();
        expect((await buscar(id)).status).toBe("aprovado");
    });
});

describe("transferências", () => {
    const creditar = (valor: number) => {
        const [chave] = [...contasFalsas.keys()];

        contasFalsas.set(chave!, { status: StatusContaPagamento.APROVADA, saldo_centavos: valor });
    };
    const transferir = (dados: object = {}, sessao = maria) => {
        return chamar("POST", "/recebimentos/transferencias", sessao, { ...TRANSFERENCIA, ...dados });
    };
    const listar = async (sessao = maria) => {
        return (await chamar("POST", "/recebimentos/transferencias/list", sessao, { page: 1, rows: 10 })).json();
    };

    it("pede a senha, transfere uma vez por pedido e acompanha a situação", async () => {
        await ativar();
        creditar(10_000);

        expect((await transferir({ senha: "outra" })).statusCode).toBeGreaterThanOrEqual(400);
        expect(transferenciasFalsas.size).toBe(0);
        expect((await transferir()).json().saldo_centavos).toBe(7_000);
        expect((await transferir()).json().saldo_centavos).toBe(7_000);

        const [id] = [...transferenciasFalsas.keys()];

        transferenciasFalsas.set(id!, { valor_centavos: 3_000, status: StatusTransferencia.CONCLUIDA });

        expect((await listar()).data).toMatchObject([{ status: "concluida", valor_centavos: 3_000 }]);
        expect((await listar(outra)).data).toEqual([]);
        expect((await transferir({}, outra)).statusCode).toBe(422);
    });

    it("marca como falha sem saldo e deixa pendente quando o provedor não responde", async () => {
        await ativar();

        expect((await transferir()).statusCode).toBe(422);
        simulacaoSubcontas.fora_do_ar = true;
        expect(
            (await transferir({ pedido_id: "0193f0c2-6f0a-7000-8000-00000000000a" })).statusCode,
        ).toBeGreaterThanOrEqual(500);

        const situacoes = await db.select({ status: transferencias.status }).from(transferencias);

        expect(situacoes.map(({ status }) => status).sort()).toEqual(["falhou", "pendente"]);
    });
});

describe("costume de pagamento", () => {
    it("devolve a mais frequente, sem o link para quem não recebe por ele", async () => {
        const buscarCostume = async (sessao = maria) => (await chamar("GET", "/recebimentos/costume", sessao)).json();

        expect(await buscarCostume()).toEqual({ costume: null, pode_cobrar: false });

        await criarOrcamento();
        await criarOrcamento();
        await criarOrcamento({ cobranca: null, pagamento: "Dinheiro na entrega" });

        expect(await buscarCostume()).toMatchObject({
            pode_cobrar: false,
            costume: { cobranca: null, pagamento: expect.stringMatching(/^Sinal: 40%; Entrega: 60%; Pix ou/) },
        });

        await ativar();
        expect(await buscarCostume()).toMatchObject({ pode_cobrar: true, costume: { cobranca: COBRANCA } });
        expect((await buscarCostume(outra)).costume).toBeNull();
    });
});

describe("exclusão da conta", () => {
    const excluir = () => chamar("POST", "/privacidade/excluir-conta", maria, { senha: SENHA });

    it("espera o saldo sair e cancela o que ainda poderia ser pago", async () => {
        await ativar();

        const { token } = await criarAprovado();
        const [chave] = [...contasFalsas.keys()];

        await pagar(token);
        contasFalsas.set(chave!, { status: StatusContaPagamento.APROVADA, saldo_centavos: 100 });
        expect((await excluir()).statusCode).toBe(422);

        contasFalsas.set(chave!, { status: StatusContaPagamento.APROVADA, saldo_centavos: 0 });
        expect((await excluir()).statusCode).toBeLessThan(300);
        expect(pegarEmitida().status).toBe(StatusFatura.CANCELADA);
        expect(await db.$count(contasPagamento)).toBe(0);
        expect(await db.$count(empresas, and(eq(empresas.nome, "João Silva")))).toBeGreaterThan(0);
    });

    it("espera o cartão ser creditado", async () => {
        await ativar();

        const { token } = await criarAprovado();

        await pagar(token, { metodo: "cartao", parcelas: 2 });
        await receberPagamento();
        expect((await excluir()).statusCode).toBe(422);
    });
});

it("o repasse nunca deixa a empresa com menos que o valor", () => {
    for (const valor of [500, 999, 40_000, 123_457]) {
        const total = repassarTarifa(valor, { percentual: 3.99, fixo_centavos: 49 });

        expect(total - Math.round(total * 0.0399) - 49).toBeGreaterThanOrEqual(valor);
        expect(total - Math.round(total * 0.0399) - 49).toBeLessThanOrEqual(valor + 1);
    }
});
