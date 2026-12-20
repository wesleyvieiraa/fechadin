import { createHmac } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { criarCanalEvolution } from "./evolution.adapter";
import { criarCanalMeta } from "./meta.adapter";
import { type ErroCanal, TemplateWhatsapp } from "./whatsapp";
import { preencherTemplate } from "./whatsapp.textos";

const WA_ID = "5542999991234";
const PDF = Buffer.from("%PDF-teste");
const DOCUMENTO = {
    wa_id: WA_ID,
    nome_arquivo: "Orçamento 0001.pdf",
    mime: "application/pdf",
    conteudo: PDF,
    legenda: "Oi",
};

const buscar = vi.fn<typeof fetch>();

const responder = (corpo: object, status = 200) => buscar.mockResolvedValueOnce(Response.json(corpo, { status }));
const obterChamada = (posicao = 0) => {
    const [url, opcoes] = buscar.mock.calls[posicao]!;

    return { url: String(url), opcoes: opcoes!, corpo: opcoes!.body };
};

beforeEach(() => {
    buscar.mockReset();
    vi.stubGlobal("fetch", buscar);
});

afterEach(() => vi.unstubAllGlobals());

describe("API oficial da Meta", () => {
    const canal = criarCanalMeta({ token: "token", numero_id: "111", app_secret: "segredo", verify_token: "ativar" });
    const montarAviso = (mensagem: object, numeroId = "111") => ({
        entry: [{ changes: [{ value: { metadata: { phone_number_id: numeroId }, messages: [mensagem] } }] }],
    });

    it("confere a assinatura do corpo", () => {
        const corpo = Buffer.from('{"a":"ã"}');
        const assinatura = `sha256=${createHmac("sha256", "segredo").update(corpo).digest("hex")}`;

        expect(canal.webhook.conferir(corpo, { "x-hub-signature-256": assinatura })).toBe(true);
        expect(canal.webhook.conferir(Buffer.from("{}"), { "x-hub-signature-256": assinatura })).toBe(false);
        expect(canal.webhook.conferir(corpo, {})).toBe(false);
    });

    it("devolve o desafio só com o token de verificação certo", () => {
        const parametros = { "hub.mode": "subscribe", "hub.challenge": "123", "hub.verify_token": "ativar" };

        expect(canal.webhook.confirmar(parametros)).toBe("123");
        expect(canal.webhook.confirmar({ ...parametros, "hub.verify_token": "outro" })).toBeNull();
        expect(canal.webhook.confirmar({})).toBeNull();
    });

    it("lê texto e mídia e ignora status, reações e outros números", () => {
        const texto = { from: "554299991234", id: "m1", type: "text", text: { body: "Oi" } };
        const imagem = {
            from: WA_ID,
            id: "m2",
            type: "image",
            image: { id: "i1", mime_type: "image/jpeg", caption: "A" },
        };

        expect(canal.webhook.interpretar(montarAviso(texto))).toEqual([
            { message_id: "m1", wa_id: WA_ID, texto: "Oi", midia: null, nao_suportada: false },
        ]);
        expect(canal.webhook.interpretar(montarAviso(imagem))[0]).toMatchObject({
            texto: "A",
            midia: { tipo: "imagem", provedor_midia_id: "i1", conteudo: null },
        });
        expect(canal.webhook.interpretar(montarAviso({ from: WA_ID, id: "m3", type: "sticker" }))[0]).toMatchObject({
            nao_suportada: true,
        });
        expect(canal.webhook.interpretar(montarAviso({ from: WA_ID, id: "m4", type: "reaction" }))).toEqual([]);
        expect(canal.webhook.interpretar(montarAviso(texto, "222"))).toEqual([]);
        expect(canal.webhook.interpretar({ entry: [{ changes: [{ value: { statuses: [{}] } }] }] })).toEqual([]);
    });

    it("sobe o PDF antes de mandar a mensagem", async () => {
        responder({ id: "arquivo-1" });
        responder({ messages: [{ id: "enviada-1" }] });

        expect(await canal.enviarDocumento(DOCUMENTO)).toBe("enviada-1");
        expect(obterChamada(0).url).toMatch(/\/111\/media$/);
        expect(JSON.parse(obterChamada(1).corpo as string)).toMatchObject({
            to: WA_ID,
            type: "document",
            document: { id: "arquivo-1", filename: "Orçamento 0001.pdf", caption: "Oi" },
        });
    });

    it("repete o código no botão do template de verificação", async () => {
        responder({ messages: [{ id: "enviada-1" }] });
        await canal.enviarTemplate({ wa_id: WA_ID, template: "codigo_verificacao", parametros: ["123456"] });

        const { template } = JSON.parse(obterChamada().corpo as string);

        expect(template.language.code).toBe("pt_BR");
        expect(template.components.map(({ type }: { type: string }) => type)).toEqual(["body", "button"]);
    });

    it("tira quebras de linha e espaços repetidos das variáveis do template", async () => {
        responder({ messages: [{ id: "enviada-1" }] });
        await canal.enviarTemplate({
            wa_id: WA_ID,
            template: "orcamento_aprovado",
            parametros: ["Ana\n\tSouza    Lima ", "Nº 0001"],
        });

        const { template } = JSON.parse(obterChamada().corpo as string);

        expect(template.components[0].parameters[0].text).toBe("Ana Souza Lima");
    });

    it("baixa a mídia em duas etapas com o token", async () => {
        responder({ url: "https://lookaside.test/arquivo", mime_type: "audio/ogg" });
        buscar.mockResolvedValueOnce(new Response("som"));

        expect(await canal.baixarMidia("i1")).toEqual({ conteudo: Buffer.from("som"), mime: "audio/ogg" });
        expect(obterChamada(1).opcoes.headers).toEqual({ authorization: "Bearer token" });
    });

    it("separa o erro definitivo do temporário, sem o corpo na mensagem", async () => {
        responder({ error: "dado pessoal" }, 400);
        responder({}, 500);

        const definitivo = await canal.enviarTexto({ wa_id: WA_ID, texto: "Oi" }).catch((erro: ErroCanal) => erro);
        const temporario = await canal.enviarTexto({ wa_id: WA_ID, texto: "Oi" }).catch((erro: ErroCanal) => erro);

        expect(definitivo).toMatchObject({ definitivo: true, message: "Meta respondeu 400." });
        expect(temporario).toMatchObject({ definitivo: false });
    });
});

describe("textos dos templates", () => {
    it("nunca começam nem terminam em variável, fora o de autenticação", () => {
        const templates = Object.values(TemplateWhatsapp).filter(
            (template) => template !== TemplateWhatsapp.CODIGO_VERIFICACAO,
        );

        for (const template of templates) {
            const texto = preencherTemplate(template, ["§", "§", "§", "§"]);

            expect(texto, template).not.toMatch(/^§|§\W*$/);
        }
    });
});

describe("Evolution Go", () => {
    const canal = criarCanalEvolution({ url: "http://localhost:4000", token: "token-da-instancia" });
    const montarAviso = (mensagem: object, informacoes: object = {}) => ({
        event: "Message",
        instanceToken: "token-da-instancia",
        data: {
            Info: {
                ID: "m1",
                Chat: "554299991234@s.whatsapp.net",
                Sender: "554299991234:12@s.whatsapp.net",
                IsFromMe: false,
                IsGroup: false,
                ...informacoes,
            },
            Message: mensagem,
        },
    });

    it("aceita só o aviso com o token da instância", () => {
        const conferir = (corpo: string) => canal.webhook.conferir(Buffer.from(corpo), {});

        expect(conferir(JSON.stringify(montarAviso({})))).toBe(true);
        expect(conferir('{"instanceToken":"outro"}')).toBe(false);
        expect(conferir('{"instanceToken":""}')).toBe(false);
        expect(conferir("{")).toBe(false);
    });

    it("lê texto curto, texto longo e legenda de documento", () => {
        const ler = (mensagem: object) => canal.webhook.interpretar(montarAviso(mensagem))[0];
        const documento = { mimetype: "application/pdf", fileName: "a.pdf", caption: "Segue" };

        expect(ler({ conversation: "Oi" })).toMatchObject({ message_id: "m1", wa_id: WA_ID, texto: "Oi", midia: null });
        expect(ler({ extendedTextMessage: { text: "Veja" } })).toMatchObject({ texto: "Veja" });
        expect(
            ler({
                documentWithCaptionMessage: { message: { documentMessage: documento } },
                base64: PDF.toString("base64"),
            }),
        ).toMatchObject({ texto: "Segue", midia: { tipo: "documento", nome_arquivo: "a.pdf", conteudo: PDF } });
        expect(ler({ stickerMessage: {} })).toMatchObject({ nao_suportada: true });
    });

    it("usa o número alternativo quando o WhatsApp esconde o principal", () => {
        const oculto = { Chat: "99@lid", Sender: "99@lid" };

        expect(
            canal.webhook.interpretar(
                montarAviso({ conversation: "Oi" }, { ...oculto, SenderAlt: "5542999991234@s.whatsapp.net" }),
            )[0],
        ).toMatchObject({ wa_id: WA_ID });
        expect(canal.webhook.interpretar(montarAviso({ conversation: "Oi" }, oculto))).toEqual([]);
    });

    it("ignora mensagens próprias, de grupo e avisos internos", () => {
        const ignorados = [
            montarAviso({ conversation: "Oi" }, { IsFromMe: true }),
            montarAviso({ conversation: "Oi" }, { IsGroup: true, Chat: "1@g.us" }),
            montarAviso({ protocolMessage: {} }),
            { event: "Receipt" },
        ];

        expect(ignorados.flatMap((aviso) => canal.webhook.interpretar(aviso))).toEqual([]);
    });

    it("manda texto, documento e o template como texto", async () => {
        responder({ data: { Info: { ID: "e1" } } });
        responder({ data: { Info: { ID: "e2" } } });
        responder({ data: {} });

        expect(await canal.enviarTexto({ wa_id: WA_ID, texto: "Oi" })).toBe("e1");
        expect(await canal.enviarDocumento(DOCUMENTO)).toBe("e2");
        expect(
            await canal.enviarTemplate({
                wa_id: WA_ID,
                template: "orcamento_aprovado",
                parametros: ["Ana", "Nº 0001"],
            }),
        ).toBeNull();

        expect(obterChamada(0)).toMatchObject({
            url: "http://localhost:4000/send/text",
            corpo: JSON.stringify({ number: WA_ID, text: "Oi", formatJid: false }),
        });
        expect((obterChamada(1).corpo as FormData).get("filename")).toBe("Orçamento 0001.pdf");
        expect(obterChamada(2).corpo).toContain("Ana aprovou o orçamento Nº 0001.");
    });
});
