import { EventoConversao, PlataformaAnuncio, StatusFatura, TipoFatura } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "../../db/conexao";
import { conversoesAnuncio, empresaAtribuicoes, faturas, usuarios } from "../../db/schema";
import { conversoesEnviadas } from "../../integracoes/anuncios/anuncios.falso";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as PlanoUtil from "../planos/plano.util";
import * as ConversaoUtil from "./conversao.util";

const EVENTO_ID = "0193f0c2-6f0a-7000-8000-0000000000aa";

let planoId: string;

const cadastrar = async (consentimento: boolean, extras: Record<string, string> = {}, whatsapp = "42999991234") => {
    const usuarioId = await cadastrarEmpresa({
        plano_id: planoId,
        whatsapp,
        email: `${whatsapp}@empresa.test`,
        atribuicao: { consentimento_anuncios: consentimento, evento_id: EVENTO_ID, ...extras },
    });
    const [usuario] = await db.select().from(usuarios).where(eq(usuarios.id, usuarioId));

    return usuario!.empresa_id;
};

const pagarAssinatura = (empresaId: string, valorCentavos: number) => {
    return db.insert(faturas).values({
        empresa_id: empresaId,
        tipo: TipoFatura.ASSINATURA,
        status: StatusFatura.PAGA,
        descricao: "Plano Essencial mensal",
        valor_centavos: valorCentavos,
        vencimento: "2026-12-18",
        pago_em: new Date(),
        url_pagamento: "https://pagamento.test/fatura",
        provedor: "simulado",
        provedor_cobranca_id: crypto.randomUUID(),
    });
};

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();
    conversoesEnviadas.length = 0;

    planoId = (await PlanoUtil.listarPublicos())[0]!.id;
});

describe("conversões de anúncio", () => {
    it("sem consentimento não guarda a visita nem envia nada", async () => {
        const empresaId = await cadastrar(false, { gclid: "clique-google", fbp: "fb.1.1.1" });

        await ConversaoUtil.enviar(empresaId, EventoConversao.CADASTRO);

        expect(await db.select().from(empresaAtribuicoes)).toHaveLength(0);
        expect(conversoesEnviadas).toHaveLength(0);
    });

    it("com consentimento envia o cadastro uma vez a cada plataforma", async () => {
        const empresaId = await cadastrar(true, { gclid: "clique-google", fbc: "fb.1.123.abc" });

        await ConversaoUtil.enviar(empresaId, EventoConversao.CADASTRO);
        await ConversaoUtil.enviar(empresaId, EventoConversao.CADASTRO);

        expect(conversoesEnviadas.map((conversao) => conversao.plataforma).sort()).toEqual([
            PlataformaAnuncio.GOOGLE_ADS,
            PlataformaAnuncio.META,
        ]);
        expect(conversoesEnviadas[0]).toMatchObject({
            evento_id: EVENTO_ID,
            telefone: "5542999991234",
            gclid: "clique-google",
            fbc: "fb.1.123.abc",
            valor_centavos: null,
        });
        expect(await db.select().from(conversoesAnuncio)).toHaveLength(2);
    });

    it("sem clique do Google, só a Meta recebe", async () => {
        const empresaId = await cadastrar(true);

        await ConversaoUtil.enviar(empresaId, EventoConversao.CADASTRO);

        expect(conversoesEnviadas.map((conversao) => conversao.plataforma)).toEqual([PlataformaAnuncio.META]);
    });

    it("a assinatura só conta com a primeira fatura paga, com o valor dela", async () => {
        const empresaId = await cadastrar(true);

        await ConversaoUtil.enviar(empresaId, EventoConversao.ASSINATURA);
        expect(conversoesEnviadas).toHaveLength(0);

        await pagarAssinatura(empresaId, 3_990);
        await ConversaoUtil.enviar(empresaId, EventoConversao.ASSINATURA);

        expect(conversoesEnviadas).toHaveLength(1);
        expect(conversoesEnviadas[0]).toMatchObject({ evento: "assinatura", valor_centavos: 3_990 });
    });

    it("a fatura de outra empresa não vira conversão desta", async () => {
        const empresaA = await cadastrar(true);
        const empresaB = await cadastrar(true, {}, "42999995678");

        await pagarAssinatura(empresaB, 7_990);
        await ConversaoUtil.enviar(empresaA, EventoConversao.ASSINATURA);

        expect(conversoesEnviadas).toHaveLength(0);
    });
});
