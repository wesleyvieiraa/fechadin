import { extrairDiaBrasilia, obterFimDoDiaBrasilia, PermissaoAdmin, somarDias, StatusFatura } from "@fechadin/shared";
import { and, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { assinaturas, auditorias, faturas } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { assinaturasFalsas, simulacao, simularEvento } from "../../integracoes/pagamentos/pagamentos.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { ENDERECO_COBRANCA } from "../../utils/testes/endereco-cobranca";
import { limparDados } from "../../utils/testes/limpar-dados";
import { processarFilaSaida } from "../../utils/testes/processar-fila-saida";
import * as AtrasoUtil from "../assinaturas/atraso.util";
import * as PagamentoUtil from "../assinaturas/pagamento.util";
import * as PlanoUtil from "../planos/plano.util";

const HOJE = extrairDiaBrasilia(new Date());
const ORCAMENTO = {
    cliente: { nome: "Ana Paula", telefone: "", email: "", documento: "" },
    itens: [{ descricao: "Pintura", quantidade: 1, unidade: "", valor_unitario_centavos: 10_000 }],
    desconto_centavos: 0,
    pagamento: "Pix",
    validade_dias: 15,
    observacoes: "",
};

type Sessao = Awaited<ReturnType<typeof criarSessaoAdmin>>;

let app: FastifyInstance;
let admin: Sessao;
let suporte: Sessao;
let planos: { gratis: string; essencial: string; profissional: string };
let token: string;
let empresaId: string;
let outraEmpresaId: string;

const entrar = async (email: string) => {
    const resposta = await app.inject({
        method: "POST",
        url: "/web/login",
        headers: { origin: env.APP_URL },
        payload: { email, senha: "senha-de-teste" },
    });

    return { token: resposta.cookies[0]!.value, empresa_id: resposta.json().empresa_id as string };
};

const web = (method: "GET" | "POST", url: string, payload?: object) => {
    return app.inject({
        method,
        url: `/web${url}`,
        headers: { origin: env.APP_URL },
        cookies: { fechadin_sessao: token },
        payload,
    });
};

const agir = (acao: string, payload: object = {}, sessao = admin, id = empresaId) => {
    return app.inject({
        method: "POST",
        url: `/admin/empresas/${id}/${acao}`,
        headers: sessao.cabecalhos,
        payload,
    });
};

const buscar = async (sessao = admin) => {
    return (await app.inject({ url: `/admin/empresas/${empresaId}`, headers: sessao.cabecalhos })).json();
};

const buscarAssinatura = async (id = empresaId) => {
    const [assinatura] = await db.select().from(assinaturas).where(eq(assinaturas.empresa_id, id));

    return assinatura!;
};

const buscarPendente = async () => {
    const [pendente] = await db
        .select()
        .from(faturas)
        .where(and(eq(faturas.empresa_id, empresaId), eq(faturas.status, StatusFatura.PENDENTE)));

    return pendente;
};

const contratar = (planoId: string) => {
    return web("POST", "/assinatura/contratar", {
        ...ENDERECO_COBRANCA,
        plano_id: planoId,
        ciclo: "mensal",
        documento: "529.982.247-25",
        cupom: "",
    });
};

const pagar = async () => {
    const pendente = await buscarPendente();

    await PagamentoUtil.registrar(simularEvento(pendente!.provedor_cobranca_id, StatusFatura.PAGA).cobranca);
};

/** Assinante com a primeira fatura paga hoje. */
const assinar = async (planoId: string) => {
    await db
        .update(assinaturas)
        .set({ teste_termina_em: new Date(Date.now() - 86_400_000) })
        .where(eq(assinaturas.empresa_id, empresaId));
    await contratar(planoId);
    await pagar();
};

const buscarCobranca = async () => assinaturasFalsas.get((await buscarAssinatura()).provedor_assinatura_id!)!;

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
    admin = await criarSessaoAdmin();
    suporte = await criarSessaoAdmin("Suporte");

    await cadastrarEmpresa({ plano_id: planos.essencial });
    await cadastrarEmpresa({ plano_id: planos.essencial, email: "maria@empresa.test", whatsapp: "42988887777" });

    outraEmpresaId = (await entrar("maria@empresa.test")).empresa_id;
    ({ token, empresa_id: empresaId } = await entrar("joao@empresa.test"));
});

afterAll(() => app.close());

describe("preço personalizado", () => {
    it("muda a fatura em aberto e as próximas, e voltar ao preço do plano desfaz", async () => {
        await contratar(planos.essencial);

        const resposta = await agir("definir-preco", { preco_centavos: 2500 });

        expect(resposta.json().valores).toEqual({ preco_plano_centavos: 3990, preco_personalizado_centavos: 2500 });
        expect((await buscarPendente())!.valor_centavos).toBe(2500);
        expect((await buscarCobranca()).valor_centavos).toBe(2500);
        expect((await web("GET", "/assinatura")).json().plano.preco_centavos).toBe(2500);

        await agir("definir-preco", { preco_centavos: null });

        expect((await buscarCobranca()).valor_centavos).toBe(3990);
        expect((await buscarAssinatura(outraEmpresaId)).preco_personalizado_centavos).toBeNull();
    });

    it("dado antes de assinar, vale na contratação", async () => {
        await agir("definir-preco", { preco_centavos: 3000 });
        await contratar(planos.essencial);

        expect((await buscarPendente())!.valor_centavos).toBe(3000);
    });

    it("some quando o cliente troca de plano", async () => {
        await assinar(planos.essencial);
        await agir("definir-preco", { preco_centavos: 2000 });

        const simulacaoTroca = await web("POST", "/assinatura/simular-troca", {
            plano_id: planos.profissional,
            ciclo: "mensal",
        });

        expect(simulacaoTroca.json()).toMatchObject({ valor_centavos: 5990, proximo_valor_centavos: 7990 });

        await web("POST", "/assinatura/trocar", { plano_id: planos.profissional, ciclo: "mensal" });
        await pagar();

        expect(await buscarAssinatura()).toMatchObject({ preco_personalizado_centavos: null });
        expect((await buscarCobranca()).valor_centavos).toBe(7990);
    });

    it("continua na troca do mensal para o anual do mesmo plano", async () => {
        await assinar(planos.essencial);
        await agir("definir-preco", { preco_centavos: 2000 });
        await web("POST", "/assinatura/trocar", { plano_id: planos.essencial, ciclo: "anual" });
        await pagar();

        expect(await buscarAssinatura()).toMatchObject({ ciclo: "anual", preco_personalizado_centavos: 2000 });
        expect((await buscarCobranca()).valor_centavos).toBe(20_000);
    });

    it("recusa valor abaixo do mínimo, plano gratuito e troca marcada", async () => {
        expect((await agir("definir-preco", { preco_centavos: 100 })).statusCode).toBe(422);
        expect((await agir("definir-preco", { preco_centavos: 0 })).statusCode).toBe(422);

        await assinar(planos.profissional);
        await web("POST", "/assinatura/trocar", { plano_id: planos.essencial, ciclo: "mensal" });

        expect((await agir("definir-preco", { preco_centavos: 2000 })).statusCode).toBe(422);
        expect((await buscar()).pode_definir_preco).toBe(false);
    });
});

describe("cortesia", () => {
    it("encerra a cobrança, libera o plano e, no prazo, passa para o gratuito", async () => {
        await contratar(planos.essencial);

        const cobrancaId = (await buscarAssinatura()).provedor_assinatura_id!;
        const ultimoDia = somarDias(HOJE, 30);
        const resposta = await agir("conceder-cortesia", { plano_id: planos.profissional, ultimo_dia: ultimoDia });

        expect(resposta.json().assinatura).toMatchObject({
            status: "ativa",
            cortesia: true,
            renova: false,
            bloqueio_em: null,
            plano: { nome: "Profissional" },
            acesso_ate: obterFimDoDiaBrasilia(ultimoDia).toISOString(),
        });
        expect(assinaturasFalsas.get(cobrancaId)!.ativa).toBe(false);
        expect(await buscarPendente()).toBeUndefined();
        expect((await contratar(planos.essencial)).statusCode).toBe(422);
        expect(await AtrasoUtil.listarVencidas()).toEqual([]);

        const depois = obterFimDoDiaBrasilia(somarDias(HOJE, 31));

        expect(await AtrasoUtil.listarVencidas(depois)).toContain(empresaId);
        expect(await db.transaction((transacao) => AtrasoUtil.verificar(transacao, empresaId, depois))).toBeNull();
        expect((await buscar()).assinatura).toMatchObject({ cortesia: false, plano: { nome: "Grátis" } });
    });

    it("sem data, vale até ser encerrada", async () => {
        await agir("conceder-cortesia", { plano_id: planos.profissional, ultimo_dia: "" });

        expect((await buscar()).assinatura.acesso_ate).toBeNull();
        expect(await AtrasoUtil.listarVencidas(new Date(Date.now() + 90 * 86_400_000))).not.toContain(empresaId);
        expect((await agir("encerrar-cortesia")).json().assinatura.plano.nome).toBe("Grátis");
        expect((await agir("encerrar-cortesia")).statusCode).toBe(422);
    });

    it("recusa plano gratuito, data passada e prazo menor que o período pago", async () => {
        await assinar(planos.essencial);

        const conceder = (planoId: string, dias: number) =>
            agir("conceder-cortesia", { plano_id: planoId, ultimo_dia: somarDias(HOJE, dias) });

        expect((await conceder(planos.gratis, 90)).statusCode).toBe(422);
        expect((await conceder(planos.essencial, -1)).statusCode).toBe(422);
        expect((await conceder(planos.essencial, 5)).statusCode).toBe(422);
        expect((await conceder(planos.essencial, 90)).statusCode).toBe(200);
    });

    it("não muda nada com o provedor fora do ar", async () => {
        await contratar(planos.essencial);
        simulacao.fora_do_ar = true;

        const resposta = await agir("trocar-plano", { plano_id: planos.profissional, ciclo: "mensal" });

        expect(resposta.statusCode).toBe(502);
        expect((await buscar()).assinatura.plano.nome).toBe("Essencial");
        expect(await db.select().from(auditorias)).toHaveLength(0);
    });
});

describe("troca de plano", () => {
    it("no teste, muda já e refaz a cobrança marcada", async () => {
        await agir("trocar-plano", { plano_id: planos.profissional, ciclo: "mensal" });

        expect((await buscar()).assinatura).toMatchObject({ status: "em_teste", plano: { nome: "Profissional" } });

        await contratar(planos.profissional);
        await agir("trocar-plano", { plano_id: planos.essencial, ciclo: "anual" });

        expect(await buscarCobranca()).toMatchObject({ valor_centavos: 39_900, ciclo: "anual", ativa: true });
        expect(await buscarPendente()).toMatchObject({ valor_centavos: 39_900 });
    });

    it("com o plano pago, segue a regra do cliente e gera a diferença", async () => {
        await assinar(planos.essencial);
        await agir("trocar-plano", { plano_id: planos.profissional, ciclo: "mensal" });

        expect((await buscar()).assinatura.plano.nome).toBe("Essencial");
        expect(await buscarPendente()).toMatchObject({ tipo: "troca_plano", valor_centavos: 4000 });
    });

    it("recusa quem não está pagando", async () => {
        await agir("conceder-cortesia", { plano_id: planos.profissional, ultimo_dia: "" });

        expect((await agir("trocar-plano", { plano_id: planos.essencial, ciclo: "mensal" })).statusCode).toBe(422);
        expect((await buscar()).pode_trocar_plano).toBe(false);
    });
});

describe("bloqueio, cota e funcionalidades", () => {
    it("bloqueado vê tudo, não cria orçamento, e pagar não libera", async () => {
        expect((await agir("bloquear")).json().bloqueio_manual).toBe(true);
        expect((await agir("bloquear")).statusCode).toBe(422);
        expect((await web("POST", "/orcamentos", ORCAMENTO)).statusCode).toBe(403);
        expect((await web("GET", "/sessao")).json().bloqueio_manual).toBe(true);

        await assinar(planos.essencial);

        expect((await web("POST", "/orcamentos", ORCAMENTO)).statusCode).toBe(403);

        await agir("desbloquear");

        expect((await web("POST", "/orcamentos", ORCAMENTO)).statusCode).toBe(200);
    });

    it("soma orçamentos extras", async () => {
        await agir("adicionar-cota", { quantidade: 5 }, suporte);

        expect((await agir("adicionar-cota", { quantidade: 10 }, suporte)).json().assinatura.cota_extra).toBe(15);
        expect((await agir("adicionar-cota", { quantidade: 0 })).statusCode).toBe(422);
    });

    it("libera, nega e muda limites só para o cliente, e desfaz", async () => {
        const definir = (funcionalidades: object, limites: object) =>
            agir("definir-funcionalidades", { funcionalidades, limites });
        const alterado = await definir(
            { catalogo_ia: true, link_aprovacao: false },
            { orcamentos_por_mes: 1, orcamentos_por_dia: null },
        );

        expect(alterado.json().assinatura.plano).toMatchObject({ orcamentos_por_mes: 1, orcamentos_por_dia: null });
        expect(alterado.json().assinatura.plano.funcionalidades).toContain("catalogo_ia");
        expect(alterado.json().assinatura.plano.funcionalidades).not.toContain("link_aprovacao");
        expect(alterado.json().condicoes_plano.funcionalidades).toContain("link_aprovacao");
        expect((await web("POST", "/orcamentos", ORCAMENTO)).statusCode).toBe(200);
        expect((await web("POST", "/orcamentos", ORCAMENTO)).statusCode).toBe(429);

        const desfeito = (await definir({}, {})).json();

        expect(desfeito.assinatura.plano).toMatchObject(desfeito.condicoes_plano);
        expect((await definir({ inventada: true }, {})).statusCode).toBe(422);
    });
});

describe("reenvio de cobrança", () => {
    const reenviar = async (id = empresaId) => {
        return agir(`faturas/${(await buscarPendente())!.id}/reenviar`, {}, suporte, id);
    };

    it("manda o endereço da tela de assinatura, até 3 vezes por hora", async () => {
        await contratar(planos.essencial);
        await processarFilaSaida();

        expect((await reenviar()).statusCode).toBe(204);

        const { mensagens } = await processarFilaSaida();

        expect(mensagens).toMatchObject([{ template: "fatura_em_aberto", wa_id: "5542999991234" }]);
        expect(mensagens[0]!.parametros[3]).toBe(`${env.APP_URL}/ajustes/assinatura`);

        await reenviar();
        await reenviar();

        expect((await reenviar()).statusCode).toBe(429);
    });

    it("recusa fatura de outro cliente ou já paga", async () => {
        await contratar(planos.essencial);

        const { id } = (await buscarPendente())!;

        expect((await reenviar(outraEmpresaId)).statusCode).toBe(404);

        await pagar();

        expect((await agir(`faturas/${id}/reenviar`, {}, suporte)).statusCode).toBe(422);
    });
});

describe("permissões", () => {
    it("o suporte padrão só altera teste, cota e cobrança", async () => {
        const respostas = [
            await agir("trocar-plano", { plano_id: planos.profissional, ciclo: "mensal" }, suporte),
            await agir("definir-preco", { preco_centavos: 2000 }, suporte),
            await agir("conceder-cortesia", { plano_id: planos.profissional, ultimo_dia: "" }, suporte),
            await agir("encerrar-cortesia", {}, suporte),
            await agir("bloquear", {}, suporte),
            await agir("definir-funcionalidades", { funcionalidades: {}, limites: {} }, suporte),
        ];

        expect(respostas.map(({ statusCode }) => statusCode)).toEqual([403, 403, 403, 403, 403, 403]);
        expect((await agir("alterar-prazo-teste", { ultimo_dia: somarDias(HOJE, 9) }, suporte)).statusCode).toBe(200);
        expect((await buscar(suporte)).valores).not.toBeNull();
    });

    it("esconde preços e faturas de quem não pode ver, e aceita liberar uma ação só", async () => {
        const restrito = await criarSessaoAdmin("Suporte", {
            [PermissaoAdmin.ASSINATURA_VALORES]: false,
            [PermissaoAdmin.ASSINATURA_FATURAS]: false,
            [PermissaoAdmin.ASSINATURA_REENVIAR_COBRANCA]: false,
            [PermissaoAdmin.CLIENTES_BLOQUEAR]: true,
        });
        const detalhe = await buscar(restrito);

        expect(detalhe.valores).toBeNull();
        expect(JSON.stringify(detalhe)).not.toContain("3990");
        expect((await agir("faturas/list", { page: 1, rows: 10 }, restrito)).statusCode).toBe(403);
        expect((await agir("bloquear", {}, restrito)).statusCode).toBe(200);
    });

    it("registra cada ação na auditoria e responde 404 para cliente inexistente", async () => {
        await agir("bloquear");

        expect(await db.select().from(auditorias)).toMatchObject([
            { acao: "bloquear", entidade_id: empresaId, administrador_id: admin.administrador_id },
        ]);
        expect((await agir("bloquear", {}, admin, crypto.randomUUID())).statusCode).toBe(404);
    });
});
