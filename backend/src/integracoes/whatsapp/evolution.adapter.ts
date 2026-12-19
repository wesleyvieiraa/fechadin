import { timingSafeEqual } from "node:crypto";

import { normalizarWaId } from "@fechadin/shared";
import { z } from "zod";

import { gerarHmac } from "../../utils/seguranca";
import { type CanalMensagem, ErroCanal, type MensagemRecebida, type MidiaRecebida } from "./whatsapp";
import { chamar, montarArquivo } from "./whatsapp.http";
import { preencherTemplate } from "./whatsapp.textos";

/** A mídia vem dentro do aviso, em base64, que ocupa um terço a mais que o arquivo. */
const LIMITE_CORPO_BYTES = 40 * 1024 * 1024;

const SUFIXO_PESSOA = "@s.whatsapp.net";

/** Envelopes que guardam a mensagem de verdade em `message`. */
const ENVELOPES = [
    "ephemeralMessage",
    "viewOnceMessage",
    "viewOnceMessageV2",
    "documentWithCaptionMessage",
    "deviceSentMessage",
];

/** Avisos internos do WhatsApp, que não são mensagem de alguém. */
const CONTEUDOS_IGNORADOS = ["protocolMessage", "reactionMessage", "encReactionMessage", "pollUpdateMessage"];

const CAMPOS_MIDIA = {
    imageMessage: "imagem",
    audioMessage: "audio",
    documentMessage: "documento",
} as const;

export type ConfiguracaoEvolution = { url: string; token: string };

const esquemaWebhook = z.object({
    event: z.literal("Message"),
    data: z.object({
        Info: z.object({
            ID: z.string().min(1),
            Chat: z.string(),
            Sender: z.string().default(""),
            SenderAlt: z.string().default(""),
            IsFromMe: z.boolean().default(false),
            IsGroup: z.boolean().default(false),
        }),
        Message: z.record(z.string(), z.unknown()),
    }),
});

const esquemaArquivo = z.object({
    mimetype: z.string().default(""),
    caption: z.string().default(""),
    fileName: z.string().optional(),
});

type ConteudoMensagem = Record<string, unknown>;

const abrirEnvelopes = (conteudo: ConteudoMensagem): ConteudoMensagem => {
    const envelope = ENVELOPES.find((campo) => (conteudo[campo] as ConteudoMensagem | undefined)?.message);

    return envelope ? abrirEnvelopes((conteudo[envelope] as { message: ConteudoMensagem }).message) : conteudo;
};

/** "554299991234:12@s.whatsapp.net" → "5542999991234"; `null` quando não é o número de uma pessoa. */
const extrairWaId = (...enderecos: string[]): string | null => {
    const endereco = enderecos.find((candidato) => candidato.endsWith(SUFIXO_PESSOA));
    const digitos = endereco && /^(\d+)(?:[:.]\d+)?@/.exec(endereco)?.[1];

    return digitos ? normalizarWaId(digitos) : null;
};

const extrairMidia = (conteudo: ConteudoMensagem, base64: unknown) => {
    const campo = (Object.keys(CAMPOS_MIDIA) as (keyof typeof CAMPOS_MIDIA)[]).find((nome) => conteudo[nome]);

    if (!campo) {
        return null;
    }

    const { mimetype, caption, fileName } = esquemaArquivo.parse(conteudo[campo]);
    const midia: MidiaRecebida = {
        tipo: CAMPOS_MIDIA[campo],
        mime: mimetype,
        nome_arquivo: fileName ?? null,
        provedor_midia_id: null,
        conteudo: typeof base64 === "string" ? Buffer.from(base64, "base64") : null,
    };

    return { midia, legenda: caption };
};

const interpretar = (corpo: unknown): MensagemRecebida[] => {
    const resultado = esquemaWebhook.safeParse(corpo);

    if (!resultado.success) {
        return [];
    }

    const { Info: informacoes, Message: bruto } = resultado.data.data;
    const waId = extrairWaId(informacoes.Chat, informacoes.Sender, informacoes.SenderAlt);
    const conteudo = abrirEnvelopes(bruto);

    if (informacoes.IsFromMe || informacoes.IsGroup || !waId || CONTEUDOS_IGNORADOS.some((campo) => conteudo[campo])) {
        return [];
    }

    const arquivo = extrairMidia(conteudo, bruto.base64 ?? conteudo.base64);
    const textoLongo = (conteudo.extendedTextMessage as { text?: string } | undefined)?.text;
    const texto = arquivo?.legenda ?? (conteudo.conversation as string | undefined) ?? textoLongo ?? "";

    return [
        {
            message_id: informacoes.ID,
            wa_id: waId,
            texto,
            midia: arquivo?.midia ?? null,
            nao_suportada: !texto && !arquivo,
        },
    ];
};

/** Evolution Go: uma instância dele, já ligada ao número do sistema. Não usa templates nem janela de 24 h. */
export const criarCanalEvolution = ({ url, token }: ConfiguracaoEvolution): CanalMensagem => {
    const enviar = async (caminho: string, opcoes: RequestInit): Promise<string | null> => {
        const resposta = await chamar("Evolution", new URL(caminho, url), {
            method: "POST",
            ...opcoes,
            headers: { apikey: token, ...opcoes.headers },
        });
        const { data } = (await resposta.json()) as { data?: { Info?: { ID?: string } } };

        return data?.Info?.ID ?? null;
    };

    const enviarTexto: CanalMensagem["enviarTexto"] = ({ wa_id, texto }) => {
        return enviar("/send/text", {
            headers: { "content-type": "application/json" },
            // Sem `formatJid: false`, ele tira o nono dígito antes de procurar o número.
            body: JSON.stringify({ number: wa_id, text: texto, formatJid: false }),
        });
    };

    return {
        enviarTexto,
        enviarDocumento: ({ wa_id, nome_arquivo, mime, conteudo, legenda }) => {
            const formulario = new FormData();

            formulario.set("number", wa_id);
            formulario.set("type", "document");
            formulario.set("filename", nome_arquivo);
            formulario.set("caption", legenda);
            formulario.set("file", montarArquivo(conteudo, mime), nome_arquivo);

            return enviar("/send/media", { body: formulario });
        },
        enviarTemplate: ({ wa_id, template, parametros }) => {
            return enviarTexto({ wa_id, texto: preencherTemplate(template, parametros) });
        },
        baixarMidia: async () => {
            throw new ErroCanal("O Evolution entrega a mídia junto com a mensagem.", true);
        },
        webhook: {
            limite_corpo_bytes: LIMITE_CORPO_BYTES,
            // O aviso não é assinado: ele traz o token da instância no próprio corpo.
            conferir: (corpoBruto) => {
                const recebido = lerTokenInstancia(corpoBruto);

                return timingSafeEqual(Buffer.from(gerarHmac(recebido)), Buffer.from(gerarHmac(token)));
            },
            interpretar,
            confirmar: () => null,
        },
    };
};

const lerTokenInstancia = (corpoBruto: Buffer): string => {
    try {
        const { instanceToken } = JSON.parse(corpoBruto.toString("utf8")) as { instanceToken?: unknown };

        return typeof instanceToken === "string" ? instanceToken : "";
    } catch {
        return "";
    }
};
