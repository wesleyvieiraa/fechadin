import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { empresas, templates } from "../../db/schema";
import { semearIa } from "../../db/seeds/ia.seed";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { arquivosEnviados } from "../../integracoes/armazenamento/armazenamento.falso";
import { entradasIa, limparIaFalsa, respostasIa } from "../../integracoes/ia/ia.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as PlanoUtil from "../planos/plano.util";

const MARCA = { nome: "Silva Reformas", documento: "11.222.333/0001-81", ramo: "reformas", cor_principal: "#7A4A22" };
const CONTATO = {
    telefone: "(42) 3222-1234",
    email: "",
    cep: "84010-000",
    logradouro: "Rua das Flores",
    numero: "100",
    complemento: "",
    bairro: "",
    cidade: "Ponta Grossa",
    uf: "PR",
};
const CONDICOES = {
    pagamento_padrao: "50% de sinal",
    parcelas_padrao: 12,
    acrescimo_padrao_percentual: 12.5,
    validade_padrao_dias: 15,
    observacoes_padrao: "",
};

let app: FastifyInstance;
let tokenJoao: string;
let tokenMaria: string;

const chamar = (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, token: string, payload?: object) => {
    return app.inject({
        method,
        url: `/web${url}`,
        headers: { origin: env.APP_URL },
        cookies: { fechadin_sessao: token },
        payload,
    });
};

const buscar = async (token: string) => (await chamar("GET", "/empresa", token)).json();

const enviarLogo = (token: string, conteudo: Buffer, tipo = "image/png") => {
    return app.inject({
        method: "POST",
        url: "/web/empresa/logo",
        headers: { origin: env.APP_URL, "content-type": tipo },
        cookies: { fechadin_sessao: token },
        payload: conteudo,
    });
};

/** Quadrado colorido de 100px no meio de uma folha branca de 400x300. */
const desenharLogo = async (cor: string, formato: "png" | "jpeg" = "png") => {
    const quadrado = await sharp({ create: { width: 100, height: 100, channels: 3, background: cor } })
        .png()
        .toBuffer();

    return sharp({ create: { width: 400, height: 300, channels: 3, background: "#ffffff" } })
        .composite([{ input: quadrado, left: 150, top: 100 }])
        .toFormat(formato)
        .toBuffer();
};

const entrar = async (email: string) => {
    const resposta = await chamar("POST", "/login", "", { email, senha: "senha-de-teste" });

    return resposta.cookies[0]!.value;
};

beforeAll(async () => {
    app = await criarApp();
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();
    await semearIa();
    arquivosEnviados.clear();

    const planoId = (await PlanoUtil.listarPublicos())[0]!.id;

    await cadastrarEmpresa({ plano_id: planoId });
    await cadastrarEmpresa({
        plano_id: planoId,
        nome: "Maria",
        email: "maria@empresa.test",
        whatsapp: "42988887777",
    });

    tokenJoao = await entrar("joao@empresa.test");
    tokenMaria = await entrar("maria@empresa.test");
});

afterAll(() => app.close());

describe("dados da empresa", () => {
    it("salva os três passos só na empresa da sessão, e salvar de novo atualiza", async () => {
        const antesMaria = await buscar(tokenMaria);

        expect((await chamar("PATCH", "/empresa/marca", tokenJoao, MARCA)).statusCode).toBe(200);
        expect((await chamar("PATCH", "/empresa/contato", tokenJoao, CONTATO)).statusCode).toBe(200);
        expect((await chamar("PATCH", "/empresa/condicoes", tokenJoao, CONDICOES)).statusCode).toBe(200);
        await chamar("PATCH", "/empresa/marca", tokenJoao, { ...MARCA, cor_principal: "#1f4e8c" });
        await chamar("PATCH", "/empresa/condicoes", tokenJoao, { ...CONDICOES, validade_padrao_dias: 30 });

        expect(await buscar(tokenJoao)).toEqual({
            nome: "Silva Reformas",
            ramo: "reformas",
            ramo_outro: null,
            wa_id: "5542999991234",
            documento: "11222333000181",
            telefone: "4232221234",
            email: null,
            cep: "84010000",
            logradouro: "Rua das Flores",
            numero: "100",
            complemento: null,
            bairro: null,
            cidade: "Ponta Grossa",
            uf: "PR",
            cor_principal: "#1f4e8c",
            logo_url: null,
            pagamento_padrao: "50% de sinal",
            parcelas_padrao: 12,
            acrescimo_padrao_percentual: 12.5,
            validade_padrao_dias: 30,
            observacoes_padrao: null,
        });
        expect(await buscar(tokenMaria)).toEqual(antesMaria);
    });

    it("exige o nome do ramo com a opção outro e o apaga ao voltar para um ramo da lista", async () => {
        const semNome = await chamar("PATCH", "/empresa/marca", tokenJoao, {
            ...MARCA,
            ramo: "outro",
            ramo_outro: " ",
        });

        expect(semNome.statusCode).toBe(422);
        expect(semNome.json().errors).toEqual(["Informe o seu ramo."]);

        await chamar("PATCH", "/empresa/marca", tokenJoao, { ...MARCA, ramo: "outro", ramo_outro: " Toldos " });
        expect(await buscar(tokenJoao)).toMatchObject({ ramo: "outro", ramo_outro: "Toldos" });

        await chamar("PATCH", "/empresa/marca", tokenJoao, { ...MARCA, ramo_outro: "Toldos" });
        expect(await buscar(tokenJoao)).toMatchObject({ ramo: "reformas", ramo_outro: null });
    });

    it("ignora empresa_id no payload", async () => {
        const [maria] = await db.select().from(empresas).where(eq(empresas.nome, "Maria"));

        await chamar("PATCH", "/empresa/marca", tokenJoao, { ...MARCA, empresa_id: maria!.id, id: maria!.id });

        expect((await buscar(tokenMaria)).nome).toBe("Maria");
        expect((await buscar(tokenJoao)).nome).toBe("Silva Reformas");
    });

    it.each([
        ["/empresa/marca", { ...MARCA, documento: "11.222.333/0001-82" }, "Confira o CPF ou CNPJ."],
        ["/empresa/marca", { ...MARCA, cor_principal: "azul" }, "Escolha a cor principal."],
        ["/empresa/contato", { ...CONTATO, cidade: " " }, "Informe a cidade."],
        ["/empresa/contato", { ...CONTATO, uf: "XX" }, "Escolha o estado."],
        ["/empresa/contato", { ...CONTATO, cep: "8401" }, "Informe os 8 dígitos do CEP."],
        ["/empresa/condicoes", { ...CONDICOES, validade_padrao_dias: null }, "Informe a validade em dias."],
        [
            "/empresa/condicoes",
            { ...CONDICOES, acrescimo_padrao_percentual: null },
            "Informe o acréscimo. Use 0 para sem juros.",
        ],
        ["/empresa/condicoes", { ...CONDICOES, pagamento_padrao: "" }, "Informe como você costuma receber."],
    ])("recusa dado inválido em %s", async (url, dados, mensagem) => {
        const resposta = await chamar("PATCH", url, tokenJoao, dados);

        expect(resposta.statusCode).toBe(422);
        expect(resposta.json()).toEqual({ errors: [mensagem] });
    });

    it("exige sessão", async () => {
        expect((await chamar("GET", "/empresa", "")).statusCode).toBe(401);
        expect((await enviarLogo("", await desenharLogo("#1f4e8c"))).statusCode).toBe(401);
    });
});

describe("logo", () => {
    it("recorta a margem, sugere a cor e guarda na pasta da empresa", async () => {
        const resposta = await enviarLogo(tokenJoao, await desenharLogo("#1f4e8c"));
        const [joao] = await db.select().from(empresas).where(eq(empresas.nome, "João Silva"));
        const [[chave, conteudo]] = [...arquivosEnviados] as [[string, Buffer]];

        expect(resposta.json()).toEqual({ logo_url: `https://arquivos.test/${chave}`, cor_sugerida: "#1f4e8c" });
        expect(chave.startsWith(`tenants/${joao!.id}/logo/`)).toBe(true);
        expect(await sharp(conteudo).metadata()).toMatchObject({ format: "png", width: 100, height: 100 });
        expect((await buscar(tokenJoao)).logo_url).toBe(resposta.json().logo_url);
        expect((await buscar(tokenMaria)).logo_url).toBeNull();
    });

    it("apaga o arquivo antigo na troca e na remoção, sem tocar no de outra empresa", async () => {
        await enviarLogo(tokenMaria, await desenharLogo("#2f6b3a"));

        const [chaveMaria] = [...arquivosEnviados.keys()];

        await enviarLogo(tokenJoao, await desenharLogo("#1f4e8c"));
        await enviarLogo(tokenJoao, await desenharLogo("#a3302a", "jpeg"), "image/jpeg");
        expect(arquivosEnviados.size).toBe(2);

        expect((await chamar("DELETE", "/empresa/logo", tokenJoao)).statusCode).toBe(204);
        expect([...arquivosEnviados.keys()]).toEqual([chaveMaria]);
        expect((await buscar(tokenJoao)).logo_url).toBeNull();
    });

    it("não sugere cor em logo preto e branco", async () => {
        expect((await enviarLogo(tokenJoao, await desenharLogo("#202020"))).json().cor_sugerida).toBeNull();
    });

    it("recusa o que não é imagem, outro tipo e arquivo grande demais", async () => {
        const falsa = await enviarLogo(tokenJoao, Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"));
        const outroTipo = await enviarLogo(tokenJoao, Buffer.from("%PDF-"), "application/pdf");
        const grande = await enviarLogo(tokenJoao, Buffer.alloc(10 * 1024 * 1024 + 1));

        expect(falsa.statusCode).toBe(422);
        expect(outroTipo.statusCode).toBe(415);
        expect(outroTipo.json()).toEqual({ errors: ["Esse tipo de arquivo não é aceito."] });
        expect(grande.statusCode).toBe(413);
        expect(grande.json()).toEqual({ errors: ["Esse arquivo é grande demais."] });
        expect(arquivosEnviados.size).toBe(0);
        expect(await db.select().from(templates)).toHaveLength(0);
    });
});

describe("assistente inicial", () => {
    it("fica pendente até encerrar, só para a empresa da sessão", async () => {
        const buscarPendente = async (token: string) => {
            return (await chamar("GET", "/sessao", token)).json().assistente_pendente;
        };

        expect(await buscarPendente(tokenJoao)).toBe(true);

        const resposta = await chamar("POST", "/empresa/encerrar-assistente", tokenJoao);

        expect(resposta.json().assistente_pendente).toBe(false);
        expect(await buscarPendente(tokenJoao)).toBe(false);
        expect(await buscarPendente(tokenMaria)).toBe(true);
    });
});

describe("POST /web/empresa/corrigir-texto", () => {
    const corrigir = (texto: string, token = tokenJoao) => {
        return chamar("POST", "/empresa/corrigir-texto", token, { campo: "pagamento_padrao", texto });
    };

    beforeEach(limparIaFalsa);

    it("devolve o texto revisado sem gravar nada", async () => {
        respostasIa.push({ texto: "À vista no Pix" });

        const resposta = await corrigir("a vista no pix");

        expect(resposta.statusCode).toBe(200);
        expect(resposta.json()).toEqual({ texto: "À vista no Pix" });
        expect((await buscar(tokenJoao)).pagamento_padrao).toBeNull();
    });

    it("mantém o original quando a revisão muda o conteúdo ou passa do limite do campo", async () => {
        respostasIa.push({ texto: "60% de sinal" }, { texto: "a".repeat(201) });

        expect((await corrigir("50% de sinal")).json()).toEqual({ texto: "50% de sinal" });
        expect((await corrigir("a".repeat(200))).json()).toEqual({ texto: "a".repeat(200) });
    });

    it("não manda a chave Pix para a IA", async () => {
        respostasIa.push({ texto: "Pix [DADO1]" });

        expect((await corrigir("pix 123.456.789-09")).json()).toEqual({ texto: "Pix 123.456.789-09" });
        expect(entradasIa[0]).not.toContain("123.456.789-09");
    });

    it("responde 503 quando a IA falha, 422 sem texto e 401 sem sessão", async () => {
        expect((await corrigir("a vista")).statusCode).toBe(503);
        expect((await corrigir("")).statusCode).toBe(422);
        expect((await corrigir("a vista", "inventado")).statusCode).toBe(401);
    });

    it("limita as correções por empresa", async () => {
        for (let i = 0; i < 40; i++) {
            await corrigir("a vista");
        }

        expect((await corrigir("a vista")).statusCode).toBe(429);
        expect((await corrigir("a vista", tokenMaria)).statusCode).toBe(503);
    });
});
