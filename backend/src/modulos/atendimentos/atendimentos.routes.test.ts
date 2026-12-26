import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { unzipSync } from "fflate";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { atendimentoAnexos, atendimentoMensagens, atendimentos, auditorias, empresas } from "../../db/schema";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import { arquivosEnviados } from "../../integracoes/armazenamento/armazenamento.falso";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import { processarFilaSaida } from "../../utils/testes/processar-fila-saida";
import * as PlanoUtil from "../planos/plano.util";

const PEDIDO = { tipo: "problema", assunto: "PDF em branco", mensagem: "O PDF abre vazio.", anexos: [] as string[] };
const FILTROS_ADMIN = {
    busca: "",
    page: 1,
    rows: 15,
    direcao: "desc",
    ordenar_por: "ultima_mensagem_em",
    situacao: "todas",
    tipo: "todos",
};

let app: FastifyInstance;
let admin: Record<string, string>;
let tokenJoao: string;
let tokenMaria: string;
let imagem: string;

type Metodo = "GET" | "POST" | "PATCH";

const chamarWeb = (metodo: Metodo, url: string, token: string, payload?: object) => {
    return app.inject({
        method: metodo,
        url: `/web${url}`,
        headers: { origin: env.APP_URL },
        cookies: { fechadin_sessao: token },
        payload,
    });
};

const chamarAdmin = (metodo: Metodo, url: string, payload?: object, headers = admin) => {
    return app.inject({ method: metodo, url: `/admin/atendimentos${url}`, headers, payload });
};

const entrar = async (email: string) => {
    return (await chamarWeb("POST", "/login", "", { email, senha: "senha-de-teste" })).cookies[0]!.value;
};

const abrir = async (dados: object = {}, token = tokenJoao): Promise<string> => {
    return (await chamarWeb("POST", "/atendimentos", token, { ...PEDIDO, ...dados })).json().id;
};

const contarNaoLidos = async (token = tokenJoao) => {
    return (await chamarWeb("GET", "/atendimentos/resumo", token)).json().nao_lidos;
};

beforeAll(async () => {
    app = await criarApp();

    const png = await sharp({ create: { width: 300, height: 300, channels: 3, background: "#cc0000" } })
        .png()
        .toBuffer();

    imagem = `data:image/png;base64,${png.toString("base64")}`;
});

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();
    arquivosEnviados.clear();

    const [, plano] = await PlanoUtil.listarPublicos();

    await cadastrarEmpresa({ plano_id: plano!.id });
    await cadastrarEmpresa({ plano_id: plano!.id, email: "maria@empresa.test", whatsapp: "42988887777" });

    tokenJoao = await entrar("joao@empresa.test");
    tokenMaria = await entrar("maria@empresa.test");
    ({ cabecalhos: admin } = await criarSessaoAdmin());
});

afterAll(() => app.close());

describe("atendimento na plataforma", () => {
    it("abre com imagem, guarda o anexo em JPEG e alerta o admin", async () => {
        const resposta = await chamarWeb("POST", "/atendimentos", tokenJoao, { ...PEDIDO, anexos: [imagem] });

        expect(resposta.statusCode).toBe(200);
        expect(resposta.json()).toMatchObject({
            tipo: "problema",
            status: "recebido",
            nao_lido: false,
            mensagens: [{ autor: "cliente", autor_nome: "João Silva", texto: PEDIDO.mensagem }],
        });
        expect(resposta.json().mensagens[0].anexos).toHaveLength(1);

        const [arquivo] = [...arquivosEnviados.values()];

        expect((await sharp(arquivo).metadata()).format).toBe("jpeg");

        await processarFilaSaida();

        const caixa = await app.inject({ method: "GET", url: "/admin/notificacoes", headers: admin });

        expect(caixa.json()).toMatchObject({
            nao_lidas: 1,
            notificacoes: [{ tipo: "atendimento", dados: { atendimento_id: resposta.json().id } }],
        });
    });

    it("recusa dados inválidos sem gravar nada", async () => {
        const enviar = async (dados: object) => {
            return (await chamarWeb("POST", "/atendimentos", tokenJoao, { ...PEDIDO, ...dados })).statusCode;
        };

        expect(await enviar({ assunto: "" })).toBe(422);
        expect(await enviar({ anexos: undefined })).toBe(422);
        expect(await enviar({ anexos: [imagem, imagem, imagem, imagem] })).toBe(422);
        expect(await enviar({ anexos: [imagem, "data:image/png;base64,AAAA"] })).toBe(422);
        expect(await db.$count(atendimentos)).toBe(0);
        expect(arquivosEnviados.size).toBe(0);
    });

    it("aceita três imagens no tamanho máximo do corpo", async () => {
        const base64 = imagem.slice(imagem.indexOf(",") + 1);
        const png = Buffer.concat([Buffer.from(base64, "base64"), Buffer.alloc(4_900_000)]);
        const grande = `data:image/png;base64,${png.toString("base64")}`;
        const resposta = await chamarWeb("POST", "/atendimentos", tokenJoao, {
            ...PEDIDO,
            anexos: [grande, grande, grande],
        });

        expect(resposta.statusCode).toBe(200);
        expect(await db.$count(atendimentoAnexos)).toBe(3);
    });

    it("não deixa uma empresa ler nem alterar o atendimento da outra", async () => {
        const id = await abrir();
        const respostas = await Promise.all([
            chamarWeb("GET", `/atendimentos/${id}`, tokenMaria),
            chamarWeb("POST", `/atendimentos/${id}/mensagens`, tokenMaria, { mensagem: "Oi", anexos: [imagem] }),
            chamarWeb("POST", `/atendimentos/${id}/marcar-lido`, tokenMaria),
        ]);

        await chamarAdmin("POST", `/${id}/mensagens`, { mensagem: "Olá" });

        const lista = await chamarWeb("POST", "/atendimentos/list", tokenMaria, { page: 1, rows: 10 });

        expect(respostas.map(({ statusCode }) => statusCode)).toEqual([404, 404, 404]);
        expect(lista.json()).toMatchObject({ total: 0, data: [] });
        expect(await contarNaoLidos(tokenMaria)).toBe(0);
        expect(arquivosEnviados.size).toBe(0);
        expect(await db.$count(atendimentoMensagens)).toBe(2);
    });

    it("exige sessão e limita os envios", async () => {
        expect((await chamarWeb("POST", "/atendimentos", "", PEDIDO)).statusCode).toBe(401);

        for (let i = 0; i < 20; i++) {
            await abrir();
        }

        expect((await chamarWeb("POST", "/atendimentos", tokenJoao, PEDIDO)).statusCode).toBe(429);
        expect((await chamarWeb("POST", "/atendimentos", tokenMaria, PEDIDO)).statusCode).toBe(200);
    });
});

describe("atendimento no admin", () => {
    it("responde, avisa por e-mail e fica não lido até a empresa abrir", async () => {
        const id = await abrir();

        await processarFilaSaida();

        const resposta = await chamarAdmin("POST", `/${id}/mensagens`, { mensagem: "Já corrigimos." });

        expect(resposta.json()).toMatchObject({
            status: "recebido",
            aguardando_resposta: false,
            usuario_email: "joao@empresa.test",
            mensagens: [{ autor: "cliente" }, { autor: "suporte", autor_nome: "Administrador de teste" }],
        });

        const { emails } = await processarFilaSaida();

        expect(emails).toHaveLength(1);
        expect(emails[0]!.para).toBe("joao@empresa.test");
        expect(emails[0]!.texto).toContain(`${env.APP_URL}/ajuda/${id}`);
        expect(await contarNaoLidos()).toBe(1);

        const aberto = (await chamarWeb("GET", `/atendimentos/${id}`, tokenJoao)).json();

        expect(aberto.nao_lido).toBe(true);
        expect(aberto.mensagens[1]).toMatchObject({ autor: "suporte", autor_nome: null, texto: "Já corrigimos." });
        expect((await chamarWeb("POST", `/atendimentos/${id}/marcar-lido`, tokenJoao)).statusCode).toBe(204);
        expect(await contarNaoLidos()).toBe(0);

        const [auditoria] = await db.select().from(auditorias).where(eq(auditorias.entidade, "atendimentos"));

        expect(auditoria).toMatchObject({ acao: "responder", entidade_id: id });
        expect(JSON.stringify(auditoria)).not.toContain("corrigimos");
    });

    it("muda a situação, e a mensagem nova da empresa reabre o resolvido", async () => {
        const id = await abrir();

        expect((await chamarAdmin("PATCH", `/${id}`, { status: "resolvido" })).json()).toMatchObject({
            status: "resolvido",
            aguardando_resposta: false,
        });
        expect((await chamarAdmin("PATCH", `/${id}`, { status: "outro" })).statusCode).toBe(422);

        const reaberto = await chamarWeb("POST", `/atendimentos/${id}/mensagens`, tokenJoao, {
            mensagem: "Voltou a acontecer.",
            anexos: [],
        });

        expect(reaberto.json()).toMatchObject({ status: "recebido" });
        expect((await chamarAdmin("GET", `/${id}`)).json().aguardando_resposta).toBe(true);
    });

    it("filtra por situação, tipo e busca, com as contagens", async () => {
        const idProblema = await abrir();

        await abrir({ tipo: "sugestao", assunto: "Modo escuro no PDF" }, tokenMaria);
        await chamarAdmin("PATCH", `/${idProblema}`, { status: "em_analise" });

        const listar = async (filtros: object) => {
            return (await chamarAdmin("POST", "/list", { ...FILTROS_ADMIN, ...filtros })).json();
        };

        expect(await listar({})).toMatchObject({
            total: 2,
            contagens: { todas: 2, recebido: 1, em_analise: 1, resolvido: 0 },
        });
        expect(await listar({ situacao: "em_analise" })).toMatchObject({ total: 1, data: [{ id: idProblema }] });
        expect(await listar({ tipo: "sugestao" })).toMatchObject({ total: 1, contagens: { todas: 1 } });
        expect(await listar({ busca: "escuro" })).toMatchObject({ total: 1, data: [{ tipo: "sugestao" }] });
    });

    it("separa a permissão de ver da de responder", async () => {
        const id = await abrir();
        const semAcesso = (await criarSessaoAdmin("Suporte", { "atendimentos.visualizar": false })).cabecalhos;
        const soVe = (await criarSessaoAdmin("Suporte", { "atendimentos.responder": false })).cabecalhos;

        expect((await chamarAdmin("GET", `/${id}`, undefined, semAcesso)).statusCode).toBe(403);
        expect((await chamarAdmin("GET", `/${id}`, undefined, soVe)).statusCode).toBe(200);
        expect((await chamarAdmin("PATCH", `/${id}`, { status: "resolvido" }, soVe)).statusCode).toBe(403);
        expect((await chamarAdmin("POST", `/${id}/mensagens`, { mensagem: "Oi" }, soVe)).statusCode).toBe(403);
    });

    it("entra na exportação de dados só da própria empresa", async () => {
        await abrir({ anexos: [imagem] });
        await abrir({ assunto: "Outro assunto" }, tokenMaria);

        const resposta = await chamarWeb("GET", "/privacidade/exportacao", tokenJoao);
        const arquivos = unzipSync(resposta.rawPayload);
        const dados = JSON.parse(Buffer.from(arquivos["dados.json"]!).toString());
        const [{ chave }] = dados.atendimentos[0].mensagens[0].anexos;

        expect(dados.atendimentos).toHaveLength(1);
        expect(dados.atendimentos[0]).toMatchObject({ assunto: PEDIDO.assunto });
        expect(Object.keys(arquivos)).toContain(chave);
    });

    it("apaga tudo com a conta e não manda e-mail depois", async () => {
        const id = await abrir({ anexos: [imagem] });

        await chamarAdmin("POST", `/${id}/mensagens`, { mensagem: "Olá" });
        await db.delete(empresas);

        expect((await processarFilaSaida()).emails).toHaveLength(0);
        expect(await db.$count(atendimentoAnexos)).toBe(0);
    });
});
