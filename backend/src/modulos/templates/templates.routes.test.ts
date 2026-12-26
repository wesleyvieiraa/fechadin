import { CAMPOS_VISIVEIS_PADRAO } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { assinaturas, orcamentoVersoes } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { paginasConvertidas } from "../../integracoes/pdf/pdf.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as OrcamentoPdfUtil from "../orcamentos/orcamento-pdf.util";
import * as PlanoUtil from "../planos/plano.util";

const MODELO = {
    layout: "classico",
    cor_principal: "#1F4E8C",
    cor_secundaria: "#E9D8C4",
    fonte: "classica",
    campos_visiveis: ["pagamento", "assinatura"],
    formato_envio: "celular",
};

const PADRAO = {
    layout: "moderno",
    cor_principal: "#33363f",
    cor_secundaria: null,
    fonte: "moderna",
    campos_visiveis: CAMPOS_VISIVEIS_PADRAO,
    formato_envio: "a4",
    logo_url: null,
};

const ORCAMENTO = {
    cliente: { nome: "Ana Paula", telefone: "", email: "", documento: "123.456.789-09" },
    itens: [{ descricao: "Pintura", quantidade: 1, unidade: "", valor_unitario_centavos: 50_000 }],
    desconto_centavos: 0,
    pagamento: "À vista no Pix",
    validade_dias: 15,
    observacoes: "Material incluso",
};

let app: FastifyInstance;
let tokenGratis: string;
let tokenEssencial: string;

const chamar = (method: "GET" | "POST" | "PATCH", url: string, token: string, payload?: object) => {
    return app.inject({
        method,
        url: `/web${url}`,
        headers: { origin: env.APP_URL },
        cookies: { fechadin_sessao: token },
        payload,
    });
};

const buscar = async (token: string) => (await chamar("GET", "/template", token)).json();

const entrar = async (email: string) => {
    return (await chamar("POST", "/login", "", { email, senha: "senha-de-teste" })).cookies[0]!.value;
};

/** HTML que viraria o PDF para celular de um orçamento novo da empresa. */
const gerarPagina = async (token: string): Promise<string> => {
    const { empresa_id } = (await chamar("GET", "/sessao", token)).json();
    const { id } = (await chamar("POST", "/orcamentos", token, ORCAMENTO)).json();
    const [versao] = await db.select().from(orcamentoVersoes).where(eq(orcamentoVersoes.orcamento_id, id));

    await OrcamentoPdfUtil.renderizar(empresa_id, versao!.id);

    return paginasConvertidas.at(-1)!;
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();

    const [gratis, essencial] = await PlanoUtil.listarPublicos();

    await cadastrarEmpresa({ plano_id: gratis!.id });
    await cadastrarEmpresa({
        plano_id: essencial!.id,
        nome: "Maria",
        email: "maria@empresa.test",
        whatsapp: "42988887777",
    });

    tokenGratis = await entrar("joao@empresa.test");
    tokenEssencial = await entrar("maria@empresa.test");
});

afterAll(() => app.close());

describe("modelo do orçamento", () => {
    it("começa no padrão e diz o que o plano libera", async () => {
        expect(await buscar(tokenGratis)).toEqual({ ...PADRAO, personalizavel: false, com_marca_dagua: true });
        expect(await buscar(tokenEssencial)).toEqual({ ...PADRAO, personalizavel: true, com_marca_dagua: false });
    });

    it("salva só na empresa da sessão, e o PDF sai com as escolhas", async () => {
        const resposta = await chamar("PATCH", "/template", tokenEssencial, MODELO);

        expect(resposta.statusCode).toBe(200);
        expect(resposta.json()).toMatchObject({
            ...MODELO,
            cor_principal: "#1f4e8c",
            cor_secundaria: "#e9d8c4",
        });
        expect(await buscar(tokenEssencial)).toEqual(resposta.json());
        expect(await buscar(tokenGratis)).toMatchObject(PADRAO);

        const pagina = await gerarPagina(tokenEssencial);

        expect(pagina).toContain("orc-classico");
        expect(pagina).toContain("--orc-secundaria:#e9d8c4");
        expect(pagina).toContain('font-family:"Lora"');
        expect(pagina).toContain("À vista no Pix");
        expect(pagina).toContain('class="orc-assinaturas"');
        expect(pagina).not.toContain("Válido até");
        expect(pagina).not.toContain("Material incluso");
        expect(pagina).not.toContain("123.456.789-09");
    });

    it("aceita esconder todos os campos", async () => {
        const resposta = await chamar("PATCH", "/template", tokenEssencial, { ...MODELO, campos_visiveis: [] });

        expect(resposta.json().campos_visiveis).toEqual([]);
        expect(await gerarPagina(tokenEssencial)).not.toContain("Forma de pagamento");
    });

    it("sem a funcionalidade no plano, só muda a cor principal e o formato de envio", async () => {
        const recusada = await chamar("PATCH", "/template", tokenGratis, MODELO);

        expect(recusada.statusCode).toBe(403);
        expect(recusada.json()).toEqual({
            errors: ["Seu plano não inclui: Template próprio."],
            funcionalidade: "template_personalizado",
        });
        expect(await buscar(tokenGratis)).toMatchObject(PADRAO);

        const basico = await chamar("PATCH", "/template/basico", tokenGratis, MODELO);

        expect(basico.json()).toMatchObject({ ...PADRAO, cor_principal: "#1f4e8c", formato_envio: "celular" });
    });

    it("ao perder a funcionalidade, o PDF volta ao padrão e a escolha fica guardada", async () => {
        const { empresa_id } = (await chamar("GET", "/sessao", tokenEssencial)).json();
        const daEmpresa = eq(assinaturas.empresa_id, empresa_id);
        const salvo = (await chamar("PATCH", "/template", tokenEssencial, MODELO)).json();
        const [original] = await db.select().from(assinaturas).where(daEmpresa);
        const sessaoGratis = (await chamar("GET", "/sessao", tokenGratis)).json();
        const [assinaturaGratis] = await db
            .select()
            .from(assinaturas)
            .where(eq(assinaturas.empresa_id, sessaoGratis.empresa_id));

        await db.update(assinaturas).set({ plano_versao_id: assinaturaGratis!.plano_versao_id }).where(daEmpresa);

        expect(await buscar(tokenEssencial)).toMatchObject({
            ...PADRAO,
            cor_principal: "#1f4e8c",
            formato_envio: "celular",
        });
        expect(await gerarPagina(tokenEssencial)).toContain("orc-moderno");

        await db.update(assinaturas).set({ plano_versao_id: original!.plano_versao_id }).where(daEmpresa);

        expect(await buscar(tokenEssencial)).toEqual(salvo);
    });

    it.each([
        [{ layout: "outro" }, "Escolha o modelo do PDF."],
        [{ fonte: "comic" }, "Escolha a fonte."],
        [{ formato_envio: "carta" }, "Escolha o PDF que vai no WhatsApp."],
        [{ cor_secundaria: "red;}" }, "Escolha a cor secundária."],
        [{ campos_visiveis: ["validade", "validade"] }, "Há um campo repetido."],
    ])("recusa %j", async (mudanca, mensagem) => {
        const resposta = await chamar("PATCH", "/template", tokenEssencial, { ...MODELO, ...mudanca });

        expect(resposta.statusCode).toBe(422);
        expect(resposta.json()).toEqual({ errors: [mensagem] });
    });

    it("exige sessão", async () => {
        expect((await chamar("GET", "/template", "")).statusCode).toBe(401);
        expect((await chamar("PATCH", "/template", "", MODELO)).statusCode).toBe(401);
        expect((await chamar("PATCH", "/template/basico", "", MODELO)).statusCode).toBe(401);
    });
});
