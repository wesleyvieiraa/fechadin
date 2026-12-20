import { createHmac, timingSafeEqual } from "node:crypto";

import { normalizarWaId } from "@fechadin/shared";
import { z } from "zod";

import {
    type CanalMensagem,
    type MensagemRecebida,
    type MensagemTemplate,
    type MidiaRecebida,
    TemplateWhatsapp,
} from "./whatsapp";
import { chamar, montarArquivo } from "./whatsapp.http";

const URL_GRAPH = "https://graph.facebook.com/v27.0";
/** Tamanho máximo de um aviso, que pode agrupar várias mensagens. */
const LIMITE_CORPO_BYTES = 3 * 1024 * 1024;

export type ConfiguracaoMeta = {
    token: string;
    numero_id: string;
    app_secret: string;
    verify_token: string;
};

const esquemaArquivo = z.object({
    id: z.string(),
    mime_type: z.string().default(""),
    caption: z.string().default(""),
    filename: z.string().optional(),
});

const esquemaMensagem = z.object({
    from: z.string(),
    id: z.string(),
    type: z.string(),
    text: z.object({ body: z.string() }).optional(),
    image: esquemaArquivo.optional(),
    audio: esquemaArquivo.optional(),
    document: esquemaArquivo.optional(),
});

const esquemaWebhook = z.object({
    entry: z.array(
        z.object({
            changes: z.array(
                z.object({
                    value: z.object({
                        metadata: z.object({ phone_number_id: z.string() }).optional(),
                        messages: z.array(z.unknown()).optional(),
                    }),
                }),
            ),
        }),
    ),
});

const TIPOS_IGNORADOS = ["reaction", "system"];

const compararSegredos = (esperado: string, recebido: string): boolean => {
    const [primeiro, segundo] = [Buffer.from(esperado), Buffer.from(recebido)];

    return primeiro.length === segundo.length && timingSafeEqual(primeiro, segundo);
};

const normalizarMensagem = (bruta: unknown): MensagemRecebida[] => {
    const resultado = esquemaMensagem.safeParse(bruta);

    if (!resultado.success || TIPOS_IGNORADOS.includes(resultado.data.type)) {
        return [];
    }

    const { from, id, text, image, audio, document } = resultado.data;
    const arquivo = image ?? audio ?? document;
    const midia: MidiaRecebida | null = arquivo
        ? {
              tipo: image ? "imagem" : audio ? "audio" : "documento",
              mime: arquivo.mime_type,
              nome_arquivo: arquivo.filename ?? null,
              provedor_midia_id: arquivo.id,
              conteudo: null,
          }
        : null;

    return [
        {
            message_id: id,
            wa_id: normalizarWaId(from),
            texto: text?.body ?? arquivo?.caption ?? "",
            midia,
            nao_suportada: !text && !midia,
        },
    ];
};

const montarComponentes = ({ template, parametros }: MensagemTemplate) => {
    const parameters = parametros.map((valor) => ({ type: "text", text: valor.replace(/\s+/g, " ").trim() }));
    const corpo = { type: "body", parameters };

    // O template de autenticação repete o código no botão de copiar.
    return template === TemplateWhatsapp.CODIGO_VERIFICACAO
        ? [corpo, { type: "button", sub_type: "url", index: "0", parameters }]
        : [corpo];
};

/** WhatsApp Cloud API oficial da Meta. */
export const criarCanalMeta = (configuracao: ConfiguracaoMeta): CanalMensagem => {
    const authorization = `Bearer ${configuracao.token}`;

    const enviar = async (waId: string, conteudo: object): Promise<string | null> => {
        const resposta = await chamar("Meta", `${URL_GRAPH}/${configuracao.numero_id}/messages`, {
            method: "POST",
            headers: { authorization, "content-type": "application/json" },
            body: JSON.stringify({
                messaging_product: "whatsapp",
                recipient_type: "individual",
                to: waId,
                ...conteudo,
            }),
        });
        const { messages } = (await resposta.json()) as { messages?: { id: string }[] };

        return messages?.[0]?.id ?? null;
    };

    return {
        enviarTexto: ({ wa_id, texto }) => enviar(wa_id, { type: "text", text: { body: texto, preview_url: false } }),
        enviarDocumento: async ({ wa_id, nome_arquivo, mime, conteudo, legenda }) => {
            const formulario = new FormData();

            formulario.set("messaging_product", "whatsapp");
            formulario.set("type", mime);
            formulario.set("file", montarArquivo(conteudo, mime), nome_arquivo);

            const resposta = await chamar("Meta", `${URL_GRAPH}/${configuracao.numero_id}/media`, {
                method: "POST",
                headers: { authorization },
                body: formulario,
            });
            const { id } = (await resposta.json()) as { id: string };

            return enviar(wa_id, { type: "document", document: { id, filename: nome_arquivo, caption: legenda } });
        },
        enviarTemplate: (mensagem) => {
            return enviar(mensagem.wa_id, {
                type: "template",
                template: {
                    name: mensagem.template,
                    language: { code: "pt_BR" },
                    components: montarComponentes(mensagem),
                },
            });
        },
        baixarMidia: async (provedorMidiaId) => {
            const resposta = await chamar("Meta", `${URL_GRAPH}/${encodeURIComponent(provedorMidiaId)}`, {
                headers: { authorization },
            });
            const { url, mime_type } = (await resposta.json()) as { url: string; mime_type: string };
            const arquivo = await chamar("Meta", url, { headers: { authorization } });

            return { conteudo: Buffer.from(await arquivo.arrayBuffer()), mime: mime_type };
        },
        webhook: {
            limite_corpo_bytes: LIMITE_CORPO_BYTES,
            conferir: (corpoBruto, cabecalhos) => {
                const assinatura = cabecalhos["x-hub-signature-256"];
                const esperada = createHmac("sha256", configuracao.app_secret).update(corpoBruto).digest("hex");

                return typeof assinatura === "string" && compararSegredos(`sha256=${esperada}`, assinatura);
            },
            interpretar: (corpo) => {
                const { data } = esquemaWebhook.safeParse(corpo);
                const valores = (data?.entry ?? []).flatMap(({ changes }) => changes.map(({ value }) => value));

                return valores
                    .filter(({ metadata }) => metadata?.phone_number_id === configuracao.numero_id)
                    .flatMap(({ messages = [] }) => messages.flatMap(normalizarMensagem));
            },
            confirmar: (parametros) => {
                const token = parametros["hub.verify_token"];
                const desafio = parametros["hub.challenge"];
                const aceito =
                    parametros["hub.mode"] === "subscribe" &&
                    typeof token === "string" &&
                    compararSegredos(configuracao.verify_token, token);

                return aceito && typeof desafio === "string" ? desafio : null;
            },
        },
    };
};
