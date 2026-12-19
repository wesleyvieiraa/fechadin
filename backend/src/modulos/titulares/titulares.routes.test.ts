import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { auditorias, clientes, empresas, pedidosTitular } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import { processarFilaSaida } from "../../utils/testes/processar-fila-saida";
import * as PlanoUtil from "../planos/plano.util";

const SENHA = "senha-de-teste";
const ORCAMENTO = {
    itens: [{ descricao: "Pintura", quantidade: 1, unidade: "", valor_unitario_centavos: 10_000 }],
    desconto_centavos: 0,
    pagamento: "Pix",
    validade_dias: 15,
    observacoes: "",
};

let app: FastifyInstance;
let cabecalhos: Record<string, string>;
let empresaJoao: string;
let empresaMaria: string;
let empresaPedro: string;

const chamarWeb = (url: string, token: string, payload?: object) => {
    return app.inject({
        method: "POST",
        url: `/web${url}`,
        headers: { origin: env.APP_URL },
        cookies: { fechadin_sessao: token },
        payload,
    });
};

const entrar = async (email: string) => {
    const resposta = await chamarWeb("/login", "", { email, senha: SENHA });

    return { token: resposta.cookies[0]!.value, empresa_id: resposta.json().empresa_id as string };
};

const chamarAdmin = (url: string, payload: object, headers = cabecalhos) => {
    return app.inject({ method: "POST", url: `/admin${url}`, headers, payload });
};

const buscar = (contato: string, headers = cabecalhos) => chamarAdmin("/titulares/buscar", { contato }, headers);

const encaminhar = (empresaId: string, contato = "(42) 98888-0000") => {
    return chamarAdmin("/titulares/pedidos", {
        empresa_id: empresaId,
        contato,
        tipo: "exclusao",
        observacao: "Quer sair.",
    });
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();

    const [, plano] = await PlanoUtil.listarPublicos();

    await cadastrarEmpresa({ plano_id: plano!.id });
    await cadastrarEmpresa({ plano_id: plano!.id, email: "maria@empresa.test", whatsapp: "42988887777" });
    await cadastrarEmpresa({ plano_id: plano!.id, email: "pedro@empresa.test", whatsapp: "42977776666" });

    const joao = await entrar("joao@empresa.test");
    const maria = await entrar("maria@empresa.test");
    const pedro = await entrar("pedro@empresa.test");

    empresaJoao = joao.empresa_id;
    empresaMaria = maria.empresa_id;
    empresaPedro = pedro.empresa_id;

    // João tem o cadastro e um orçamento da Ana; Maria só um orçamento, com o cliente sem cadastro; Pedro, outra pessoa.
    await chamarWeb("/orcamentos", joao.token, {
        ...ORCAMENTO,
        cliente: { nome: "Ana Paula", telefone: "42988880000", email: "ana@cliente.test", documento: "" },
    });
    await chamarWeb("/orcamentos", maria.token, {
        ...ORCAMENTO,
        cliente: { nome: "Ana P.", telefone: "(42) 98888-0000", email: "", documento: "" },
    });
    await db.delete(clientes).where(eq(clientes.empresa_id, empresaMaria));
    await chamarWeb("/orcamentos", pedro.token, {
        ...ORCAMENTO,
        cliente: { nome: "Bruno", telefone: "42911112222", email: "", documento: "" },
    });

    ({ cabecalhos } = await criarSessaoAdmin());
});

afterAll(() => app.close());

describe("busca de titular", () => {
    it("acha o telefone em qualquer formato, agrupado pela empresa responsável", async () => {
        const resposta = await buscar("+55 42 98888-0000");

        expect(resposta.statusCode).toBe(200);

        const { empresas: encontradas } = resposta.json();

        expect(encontradas.map(({ empresa_id }: { empresa_id: string }) => empresa_id).sort()).toEqual(
            [empresaJoao, empresaMaria].sort(),
        );
        expect(encontradas.find(({ empresa_id }: { empresa_id: string }) => empresa_id === empresaJoao)).toMatchObject({
            dono_email: "joao@empresa.test",
            clientes: [{ nome: "Ana Paula", telefone: "42988880000" }],
            orcamentos: [{ numero: 1, cliente_nome: "Ana Paula" }],
        });
        expect(encontradas.find(({ empresa_id }: { empresa_id: string }) => empresa_id === empresaMaria)).toMatchObject(
            {
                clientes: [],
                orcamentos: [{ numero: 1, cliente_nome: "Ana P." }],
            },
        );
        expect(JSON.stringify(encontradas)).not.toContain("Bruno");
    });

    it("acha pelo e-mail sem diferenciar maiúsculas e recusa contato inválido", async () => {
        const { empresas: encontradas } = (await buscar("ANA@cliente.test")).json();

        expect(encontradas).toHaveLength(1);
        expect(encontradas[0].empresa_id).toBe(empresaJoao);
        expect((await buscar("123")).statusCode).toBe(422);
        expect((await buscar("ninguem@cliente.test")).json()).toEqual({ empresas: [] });
    });

    it("exige a permissão de atender titulares", async () => {
        const { cabecalhos: suporte } = await criarSessaoAdmin("Suporte");

        expect((await buscar("42988880000", suporte)).statusCode).toBe(403);
    });
});

describe("encaminhamento do pedido", () => {
    it("manda o e-mail só ao dono da empresa escolhida, grava o pedido e audita", async () => {
        const resposta = await encaminhar(empresaJoao);

        expect(resposta.statusCode).toBe(204);

        const { emails } = await processarFilaSaida();

        expect(emails).toHaveLength(1);
        expect(emails[0]!.para).toBe("joao@empresa.test");
        expect(emails[0]!.texto).toContain("Exclusão dos dados");
        expect(emails[0]!.texto).toContain("(42) 98888-0000");
        expect(emails[0]!.texto).not.toMatch(/maria|pedro/i);

        const [pedido] = await db.select().from(pedidosTitular);
        const [auditoria] = await db.select().from(auditorias).where(eq(auditorias.entidade, "pedidos_titular"));

        expect(pedido).toMatchObject({ empresa_id: empresaJoao, tipo: "exclusao", observacao: "Quer sair." });
        expect(auditoria).toMatchObject({ acao: "encaminhar", entidade_id: pedido!.id });
        expect(JSON.stringify(auditoria!.depois)).not.toContain("98888");

        const lista = await chamarAdmin("/titulares/pedidos/list", {
            busca: "",
            page: 1,
            rows: 10,
            ordenar_por: "criado_em",
            direcao: "desc",
        });

        expect(lista.json()).toMatchObject({ total: 1, data: [{ empresa_nome: "João Silva", tipo: "exclusao" }] });
    });

    it("recusa encaminhar a uma empresa que não tem dados do contato", async () => {
        const resposta = await encaminhar(empresaPedro);

        expect(resposta.statusCode).toBe(422);
        expect(await db.$count(pedidosTitular)).toBe(0);
        expect((await processarFilaSaida()).emails).toHaveLength(0);
    });

    it("não envia nada se a conta for excluída antes do e-mail sair, e o pedido fica sem empresa", async () => {
        await encaminhar(empresaJoao);
        await db.delete(empresas).where(eq(empresas.id, empresaJoao));

        expect((await processarFilaSaida()).emails).toHaveLength(0);
        expect(await db.select({ empresa_id: pedidosTitular.empresa_id }).from(pedidosTitular)).toEqual([
            { empresa_id: null },
        ]);
    });
});
