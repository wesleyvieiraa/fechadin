import { type FiltrosGateway, type ListaGateway, OperacaoGateway, StatusFatura, TipoFatura } from "@fechadin/shared";
import type { Job } from "bullmq";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { db } from "../../db/conexao";
import { empresas, faturas, gatewayLogs } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { PROCESSADORES_AGENDADOS } from "../../filas/workers";
import * as RegistroGatewayUtil from "../../integracoes/pagamentos/registro-gateway.util";
import { executarComContexto } from "../../utils/contexto-execucao";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as AssinaturaUtil from "../assinaturas/assinatura.util";
import * as PlanoUtil from "../planos/plano.util";
import { JOB_LIMPAR_GATEWAY_LOGS } from "./gateway-log.jobs";

const FILTROS: FiltrosGateway = {
    busca: "",
    page: 1,
    rows: 15,
    direcao: "desc",
    situacao: "todas",
    ordenar_por: "criado_em",
};
const CHAMADA: RegistroGatewayUtil.ChamadaGateway = {
    provedor: "asaas",
    operacao: OperacaoGateway.PAGAR_COM_CARTAO,
    provedor_cobranca_id: "pay_1",
    metodo: "POST",
    caminho: "/payments/pay_1/payWithCreditCard",
    status_http: 200,
    duracao_ms: 120,
    erro: null,
    enviado: { creditCardToken: "tok_secreto" },
    recebido: { id: "pay_1", status: "CONFIRMED" },
};

let app: FastifyInstance;
let cabecalhos: Record<string, string>;
let empresaId: string;

const listar = async (filtros: Partial<FiltrosGateway> = {}): Promise<ListaGateway> => {
    const resposta = await app.inject({
        method: "POST",
        url: "/admin/sistema/gateway/list",
        headers: cabecalhos,
        payload: { ...FILTROS, ...filtros },
    });

    return resposta.json();
};

const registrar = async (mudancas: Partial<RegistroGatewayUtil.ChamadaGateway> = {}) => {
    executarComContexto({ empresa_id: empresaId }, () => RegistroGatewayUtil.registrar({ ...CHAMADA, ...mudancas }));
    await RegistroGatewayUtil.aguardarPendentes();
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();

    const [plano] = await PlanoUtil.listarPublicos();

    await cadastrarEmpresa({ plano_id: plano!.id });
    cabecalhos = (await criarSessaoAdmin()).cabecalhos;

    const [empresa] = await db.select().from(empresas);

    empresaId = empresa!.id;
});

afterAll(() => app.close());

describe("registro do gateway", () => {
    it("lista com o cliente e a fatura, sem o token, e continua depois que a conta é excluída", async () => {
        await db.insert(faturas).values({
            empresa_id: empresaId,
            tipo: TipoFatura.ASSINATURA,
            status: StatusFatura.PENDENTE,
            descricao: "Plano Essencial mensal",
            valor_centavos: 3990,
            vencimento: "2026-12-28",
            url_pagamento: "http://localhost/pagar",
            provedor: "asaas",
            provedor_cobranca_id: "pay_1",
        });
        await registrar();

        const [empresa] = await db.select().from(empresas);
        const { data } = await listar();

        expect(data).toMatchObject([
            {
                empresa_id: empresaId,
                empresa_nome: empresa!.nome,
                fatura_descricao: "Plano Essencial mensal",
                enviado: { creditCardToken: "[oculto]" },
                recebido: { id: "pay_1", status: "CONFIRMED" },
            },
        ]);

        await db.delete(empresas).where(eq(empresas.id, empresaId));

        expect((await listar()).data).toMatchObject([{ empresa_id: empresaId, empresa_nome: null }]);
    });

    it("separa as situações e busca por cliente, operação e cobrança", async () => {
        await registrar();
        await registrar({ status_http: 400, erro: "invalid_creditCard" });
        await registrar({ status_http: null, erro: "TimeoutError", operacao: OperacaoGateway.GERAR_PIX });
        await registrar({ status_http: 503, provedor_cobranca_id: "pay_2", caminho: "/payments/pay_2" });
        await registrar({ operacao: OperacaoGateway.RECEBER_AVISO, status_http: 401 });

        const [empresa] = await db.select().from(empresas);

        expect((await listar()).contagens).toEqual({ todas: 5, aceitas: 1, recusadas: 1, falhas: 2, avisos: 1 });
        expect((await listar({ situacao: "falhas" })).total).toBe(2);
        expect((await listar({ busca: "cartão" })).total).toBe(3);
        expect((await listar({ busca: "pay_2" })).total).toBe(1);
        expect((await listar({ busca: empresa!.nome })).total).toBe(5);
        expect((await listar({ busca: "nada disso" })).total).toBe(0);
    });

    it("mantém a linha quando a transação é desfeita, com a empresa da assinatura travada", async () => {
        await executarComContexto({}, () =>
            db.transaction(async (transacao) => {
                await AssinaturaUtil.travar(transacao, empresaId);
                RegistroGatewayUtil.registrar(CHAMADA);

                throw new Error("desfaz");
            }),
        ).catch(() => undefined);
        await RegistroGatewayUtil.aguardarPendentes();

        expect((await listar()).data).toMatchObject([{ empresa_id: empresaId }]);
    });

    it("não lança erro quando a gravação falha", async () => {
        await expect(registrar({ status_http: 10 ** 12 })).resolves.toBeUndefined();
        expect((await listar()).total).toBe(0);
    });

    it("exige a permissão de ver o sistema", async () => {
        const suporte = await criarSessaoAdmin("Suporte");
        const resposta = await app.inject({
            method: "POST",
            url: "/admin/sistema/gateway/list",
            headers: suporte.cabecalhos,
            payload: FILTROS,
        });

        expect(resposta.statusCode).toBe(403);
    });

    it("o job apaga só o que passou de 5 anos", async () => {
        const antiga = new Date();

        antiga.setUTCFullYear(antiga.getUTCFullYear() - 5, antiga.getUTCMonth(), antiga.getUTCDate() - 2);
        await registrar();
        await db.update(gatewayLogs).set({ criado_em: antiga });
        await registrar({ provedor_cobranca_id: "pay_novo" });

        await PROCESSADORES_AGENDADOS[JOB_LIMPAR_GATEWAY_LOGS]!({} as Job);

        expect(await db.select().from(gatewayLogs)).toMatchObject([{ provedor_cobranca_id: "pay_novo" }]);
    });
});
