import type { CaixaNotificacoesAdmin, LinkTelegram } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { db } from "../../db/conexao";
import { administradores, empresas, iaUsos } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { limparTelegramFalso, NOME_BOT_FALSO, telegramFalso } from "../../integracoes/telegram/telegram.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as AlertaGastoIaUtil from "../ia/alerta-gasto-ia.util";
import * as PlanoUtil from "../planos/plano.util";

const AGORA = new Date("2026-12-17T15:00:00-03:00");

let app: FastifyInstance;
let cabecalhos: Record<string, string>;

const enviar = (method: "GET" | "POST" | "PATCH" | "DELETE", caminho: string, payload?: object) => {
    return app.inject({ method, url: `/admin${caminho}`, headers: cabecalhos, payload });
};

const registrarGasto = async (empresaId: string, custoBrl: number, criadoEm: Date) => {
    await db.insert(iaUsos).values({
        empresa_id: empresaId,
        tarefa: "extracao_orcamento",
        provedor: "anthropic",
        modelo: "claude-haiku-5-5",
        prompt_versao: 1,
        tentativa: 1,
        status: "sucesso",
        tokens_entrada: 0,
        tokens_saida: 0,
        tokens_cache: 0,
        tokens_escrita_cache: 0,
        segundos_audio: 0,
        preco_snapshot: { entrada: 0, saida: 0, cache: 0, escrita_cache: 0, minuto: 0 },
        custo_usd: custoBrl / 6,
        cotacao_usd_brl: 6,
        cotacao_dia: "2026-12-16",
        fator_cambio: 1,
        custo_brl: custoBrl,
        latencia_ms: 1000,
        criado_em: criadoEm,
    });
};

const cadastrarDuasEmpresas = async () => {
    await semearFuncionalidades();
    await semearPlanos();

    const planoId = (await PlanoUtil.listarPublicos())[0]!.id;

    await cadastrarEmpresa({ plano_id: planoId, nome: "Ana Gastona" });
    await cadastrarEmpresa({
        plano_id: planoId,
        nome: "Beto Econômico",
        email: "beto@empresa.test",
        whatsapp: "42988887777",
    });

    const cadastradas = await db.select({ id: empresas.id, nome: empresas.nome }).from(empresas);

    return {
        gastona: cadastradas.find((empresa) => empresa.nome === "Ana Gastona")!.id,
        economica: cadastradas.find((empresa) => empresa.nome === "Beto Econômico")!.id,
    };
};

const conectarTelegram = async (chatId: string) => {
    const link: LinkTelegram = (await enviar("POST", "/telegram/vincular")).json();
    const codigo = new URL(link.link).searchParams.get("start");

    telegramFalso.atualizacoes.push({ atualizacao_id: 10, chat_id: chatId, privado: true, texto: `/start ${codigo}` });

    return enviar("POST", "/telegram/confirmar");
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    limparTelegramFalso();

    const sessao = await criarSessaoAdmin();

    cabecalhos = sessao.cabecalhos;
});

afterAll(async () => {
    await app.close();
});

describe("alertas de gasto de IA", () => {
    it("avisa a empresa acima do limite do mês e o dia acima do limite, uma vez só, no sino e no Telegram", async () => {
        const { gastona, economica } = await cadastrarDuasEmpresas();

        await conectarTelegram("777");
        telegramFalso.enviadas = [];

        await registrarGasto(gastona, 30, new Date("2026-12-02T10:00:00-03:00"));
        await registrarGasto(gastona, 65, new Date("2026-12-17T09:00:00-03:00"));
        await registrarGasto(economica, 39, new Date("2026-12-17T10:00:00-03:00"));
        await registrarGasto(gastona, 100, new Date("2026-11-30T10:00:00-03:00"));
        await registrarGasto(economica, 50, new Date("2026-12-17T16:00:00-03:00"));

        const criadas = await AlertaGastoIaUtil.verificar(AGORA);

        expect(criadas.map((notificacao) => notificacao.tipo).sort()).toEqual(["ia_gasto_diario", "ia_gasto_empresa"]);
        expect(criadas.find((notificacao) => notificacao.tipo === "ia_gasto_empresa")).toMatchObject({
            titulo: "Ana Gastona passou do limite de IA no mês",
            dados: { empresa_id: gastona, mes: "2026-12" },
        });
        expect(criadas.find((notificacao) => notificacao.tipo === "ia_gasto_diario")?.mensagem).toMatch(/R\$\s104,00/);
        expect(telegramFalso.enviadas).toHaveLength(1);
        expect(telegramFalso.enviadas[0]).toMatchObject({ chat_id: "777" });
        expect(telegramFalso.enviadas[0]!.texto).toContain("Ana Gastona");

        expect(await AlertaGastoIaUtil.verificar(AGORA)).toEqual([]);
        expect(telegramFalso.enviadas).toHaveLength(1);

        const caixa: CaixaNotificacoesAdmin = (await enviar("GET", "/notificacoes")).json();

        expect(caixa.nao_lidas).toBe(2);

        const depoisDeLer: CaixaNotificacoesAdmin = (
            await enviar("POST", `/notificacoes/${caixa.notificacoes[0]!.id}/lida`)
        ).json();

        expect(depoisDeLer.nao_lidas).toBe(1);
        expect((await enviar("POST", "/notificacoes/lidas")).json().nao_lidas).toBe(0);
    });

    it("usa os limites salvos no admin", async () => {
        const { economica } = await cadastrarDuasEmpresas();

        expect((await enviar("GET", "/ia/alertas")).json()).toEqual({
            ia_limite_empresa_mes_centavos: 4000,
            ia_limite_dia_centavos: 10000,
        });

        const salvos = await enviar("PATCH", "/ia/alertas", {
            ia_limite_empresa_mes_centavos: 1000,
            ia_limite_dia_centavos: 100_000,
        });

        expect(salvos.statusCode).toBe(200);
        expect((await enviar("PATCH", "/ia/alertas", { ia_limite_empresa_mes_centavos: 0 })).statusCode).toBe(422);

        await registrarGasto(economica, 11, new Date("2026-12-17T10:00:00-03:00"));

        const criadas = await AlertaGastoIaUtil.verificar(AGORA);

        expect(criadas.map((notificacao) => notificacao.tipo)).toEqual(["ia_gasto_empresa"]);
    });

    it("não manda Telegram a quem não tem a permissão e segue quando um administrador bloqueou o bot", async () => {
        const { gastona } = await cadastrarDuasEmpresas();

        await conectarTelegram("111");

        cabecalhos = (await criarSessaoAdmin()).cabecalhos;
        await conectarTelegram("222");

        const semPermissao = await criarSessaoAdmin("Administrador", { "alertas.receber": false });

        await db
            .update(administradores)
            .set({ telegram_chat_id: "333" })
            .where(eq(administradores.id, semPermissao.administrador_id));

        telegramFalso.enviadas = [];
        telegramFalso.recusados.add("111");
        await registrarGasto(gastona, 45, new Date("2026-12-10T10:00:00-03:00"));
        await AlertaGastoIaUtil.verificar(AGORA);

        expect(telegramFalso.enviadas.map((mensagem) => mensagem.chat_id)).toEqual(["222"]);
    });
});

describe("Telegram do administrador", () => {
    it("conecta pelo link do bot, testa e desconecta", async () => {
        expect((await enviar("GET", "/telegram")).json()).toEqual({ configurado: true, conectado: false });

        const link: LinkTelegram = (await enviar("POST", "/telegram/vincular")).json();

        expect(link.link).toMatch(new RegExp(`^https://t\\.me/${NOME_BOT_FALSO}\\?start=[\\w-]+$`));
        expect((await enviar("POST", "/telegram/testar")).statusCode).toBe(422);

        const codigo = new URL(link.link).searchParams.get("start");

        telegramFalso.atualizacoes.push(
            { atualizacao_id: 5, chat_id: "999", privado: false, texto: `/start ${codigo}` },
            { atualizacao_id: 6, chat_id: "555", privado: true, texto: "/start codigo-errado" },
            { atualizacao_id: 7, chat_id: "555", privado: true, texto: `/start ${codigo}` },
        );

        expect((await enviar("POST", "/telegram/confirmar")).json()).toEqual({ configurado: true, conectado: true });
        expect(telegramFalso.atualizacoes).toEqual([]);
        expect(telegramFalso.enviadas.map((mensagem) => mensagem.chat_id)).toEqual(["555"]);
        expect((await enviar("POST", "/telegram/testar")).statusCode).toBe(204);
        expect((await enviar("DELETE", "/telegram")).json().conectado).toBe(false);
    });

    it("responde 422 sem bot configurado e 403 sem a permissão de receber alertas", async () => {
        telegramFalso.configurado = false;

        expect((await enviar("POST", "/telegram/vincular")).statusCode).toBe(422);

        cabecalhos = (await criarSessaoAdmin("Suporte")).cabecalhos;

        expect((await enviar("GET", "/notificacoes")).statusCode).toBe(403);
        expect((await enviar("GET", "/telegram")).statusCode).toBe(403);
    });
});
