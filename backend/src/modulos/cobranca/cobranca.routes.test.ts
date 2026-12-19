import {
    extrairDiaBrasilia,
    type ListaAssinaturasAdmin,
    type ListaFaturasAdmin,
    somarDias,
    StatusAssinatura,
    StatusFatura,
    TipoFatura,
} from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { db } from "../../db/conexao";
import { assinaturas, empresas, faturas } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as PlanoUtil from "../planos/plano.util";

const HOJE = extrairDiaBrasilia(new Date());
const FILTROS_ASSINATURAS = { busca: "", page: 1, rows: 15, direcao: "asc", situacao: "todas", ordenar_por: "cliente" };
const FILTROS_FATURAS = { busca: "", page: 1, rows: 15, direcao: "desc", situacao: "todas", ordenar_por: "vencimento" };

let app: FastifyInstance;
let cabecalhos: Record<string, string>;
let ids: { ana: string; beto: string; caio: string };

const enviar = (url: string, payload: object, headers = cabecalhos) => {
    return app.inject({ method: "POST", url: `/admin${url}`, headers, payload });
};

const listarAssinaturas = async (filtros: object = {}): Promise<ListaAssinaturasAdmin> => {
    return (await enviar("/assinaturas/list", { ...FILTROS_ASSINATURAS, ...filtros })).json();
};

const listarFaturas = async (filtros: object = {}): Promise<ListaFaturasAdmin> => {
    return (await enviar("/faturas/list", { ...FILTROS_FATURAS, ...filtros })).json();
};

const criarFatura = (empresaId: string, status: StatusFatura, vencimento: string, valorCentavos: number) => {
    return db.insert(faturas).values({
        empresa_id: empresaId,
        tipo: TipoFatura.ASSINATURA,
        status,
        descricao: "Plano Essencial mensal",
        valor_centavos: valorCentavos,
        vencimento,
        pago_em: status === StatusFatura.PAGA ? new Date() : null,
        url_pagamento: "https://pagamento.test/fatura",
        provedor: "simulado",
        provedor_cobranca_id: crypto.randomUUID(),
    });
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();

    const essencial = (await PlanoUtil.listarPublicos())[1]!.id;

    await cadastrarEmpresa({ plano_id: essencial, nome: "Ana Reformas" });
    await cadastrarEmpresa({
        plano_id: essencial,
        nome: "Beto Pinturas",
        email: "beto@empresa.test",
        whatsapp: "42988887777",
    });
    await cadastrarEmpresa({
        plano_id: essencial,
        nome: "Caio Elétrica",
        email: "caio@empresa.test",
        whatsapp: "42977776666",
    });

    const cadastradas = await db.select({ id: empresas.id, nome: empresas.nome }).from(empresas);
    const buscarId = (inicio: string) => cadastradas.find((empresa) => empresa.nome.startsWith(inicio))!.id;

    ids = { ana: buscarId("Ana"), beto: buscarId("Beto"), caio: buscarId("Caio") };
    cabecalhos = (await criarSessaoAdmin()).cabecalhos;
});

afterAll(() => app.close());

describe("assinaturas do admin", () => {
    it("filtra por situação, conta cada uma e calcula a mensalidade", async () => {
        await db
            .update(assinaturas)
            .set({ status: StatusAssinatura.ATIVA, ciclo: "anual", periodo_termina_em: new Date() })
            .where(eq(assinaturas.empresa_id, ids.ana));
        await db
            .update(assinaturas)
            .set({ status: StatusAssinatura.EM_ATRASO, preco_personalizado_centavos: 2_500 })
            .where(eq(assinaturas.empresa_id, ids.beto));
        await db
            .update(assinaturas)
            .set({ status: StatusAssinatura.ATIVA, cortesia: true })
            .where(eq(assinaturas.empresa_id, ids.caio));

        const todas = await listarAssinaturas();

        expect(todas.contagens).toEqual({
            todas: 3,
            em_teste: 0,
            ativa: 1,
            em_atraso: 1,
            bloqueada: 0,
            cancelada: 0,
            cortesia: 1,
        });
        expect(todas.data.map((assinatura) => [assinatura.empresa_nome, assinatura.mensalidade_centavos])).toEqual([
            ["Ana Reformas", 3_325],
            ["Beto Pinturas", 2_500],
            ["Caio Elétrica", 0],
        ]);

        const atrasadas = await listarAssinaturas({ situacao: "em_atraso" });

        expect(atrasadas.data).toHaveLength(1);
        expect(atrasadas.data[0]).toMatchObject({ empresa_nome: "Beto Pinturas", preco_personalizado: true });
        expect((await listarAssinaturas({ busca: "caio" })).data.map((assinatura) => assinatura.status)).toEqual([
            "ativa",
        ]);
        expect((await listarAssinaturas({ ordenar_por: "mensalidade", direcao: "desc" })).data[0]!.empresa_nome).toBe(
            "Ana Reformas",
        );
    });
});

describe("faturas do admin", () => {
    it("separa em aberto e vencidas, soma os valores e mantém as de conta excluída", async () => {
        await criarFatura(ids.ana, StatusFatura.PENDENTE, somarDias(HOJE, 3), 3_990);
        await criarFatura(ids.beto, StatusFatura.PENDENTE, somarDias(HOJE, -2), 7_990);
        await criarFatura(ids.beto, StatusFatura.PAGA, somarDias(HOJE, -32), 7_990);
        await criarFatura(ids.caio, StatusFatura.PENDENTE, somarDias(HOJE, -10), 990);
        await db.delete(empresas).where(eq(empresas.id, ids.caio));

        const todas = await listarFaturas();

        expect(todas.total).toBe(4);
        expect(todas.contagens).toEqual({
            todas: 4,
            em_aberto: 1,
            vencida: 2,
            paga: 1,
            cancelada: 0,
            estornada: 0,
        });
        expect(todas.em_aberto_centavos).toBe(3_990);
        expect(todas.vencidas_centavos).toBe(8_980);
        expect(todas.data.find((fatura) => fatura.valor_centavos === 990)).toMatchObject({
            empresa_id: null,
            empresa_nome: null,
        });

        const vencidas = await listarFaturas({ situacao: "vencida", ordenar_por: "valor" });

        expect(vencidas.data.map((fatura) => fatura.valor_centavos)).toEqual([7_990, 990]);
        expect((await listarFaturas({ busca: "beto" })).total).toBe(2);
    });

    it("exige a permissão de cada lista", async () => {
        const suporte = (
            await criarSessaoAdmin("Suporte", { "assinatura.faturas": false, "assinatura.valores": false })
        ).cabecalhos;

        expect((await enviar("/assinaturas/list", FILTROS_ASSINATURAS, suporte)).statusCode).toBe(403);
        expect((await enviar("/faturas/list", FILTROS_FATURAS, suporte)).statusCode).toBe(403);
        expect((await enviar("/faturas/list", { ...FILTROS_FATURAS, situacao: "atrasada" })).statusCode).toBe(422);
    });
});
