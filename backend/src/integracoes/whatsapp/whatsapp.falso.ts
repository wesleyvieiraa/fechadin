import { appendFile } from "node:fs/promises";

import { z } from "zod";

import { env } from "../../config/env";
import type { CanalMensagem, MensagemDocumento, MensagemTemplate, MensagemTexto, MidiaBaixada } from "./whatsapp";

const ARQUIVO_MENSAGENS = "whatsapp-simulado.log";
const LIMITE_CORPO_BYTES = 40 * 1024 * 1024;

/** Mensagens "enviadas" neste processo, para os testes conferirem. */
export const mensagensEnviadas: MensagemTemplate[] = [];
export const textosEnviados: MensagemTexto[] = [];
export const documentosEnviados: MensagemDocumento[] = [];

/** Conteúdo que `baixarMidia` devolve, por id. */
export const midiasDisponiveis = new Map<string, MidiaBaixada>();

const registrar = async (waId: string, ...partes: string[]): Promise<null> => {
    if (env.NODE_ENV !== "test") {
        await appendFile(ARQUIVO_MENSAGENS, `${[new Date().toISOString(), waId, ...partes].join(" ")}\n`);
    }

    return null;
};

/** Formato do webhook simulado: o mesmo da mensagem normalizada, com o arquivo em base64. */
const esquemaWebhook = z.object({
    message_id: z.string(),
    wa_id: z.string(),
    texto: z.string().default(""),
    midia: z
        .object({
            tipo: z.enum(["imagem", "audio", "documento"]),
            mime: z.string(),
            nome_arquivo: z.string().nullable().default(null),
            provedor_midia_id: z.string().nullable().default(null),
            conteudo: z
                .string()
                .transform((base64) => Buffer.from(base64, "base64"))
                .nullable()
                .default(null),
        })
        .nullable()
        .default(null),
    nao_suportada: z.boolean().default(false),
});

/** Não envia nada: guarda em memória e, fora dos testes, num arquivo ignorado pelo git. */
export const canalFalso: CanalMensagem = {
    enviarTexto: (mensagem) => {
        textosEnviados.push(mensagem);

        return registrar(mensagem.wa_id, "texto", mensagem.texto);
    },
    enviarDocumento: (mensagem) => {
        documentosEnviados.push(mensagem);

        return registrar(mensagem.wa_id, "documento", mensagem.nome_arquivo, mensagem.legenda);
    },
    enviarTemplate: (mensagem) => {
        mensagensEnviadas.push(mensagem);

        return registrar(mensagem.wa_id, mensagem.template, ...mensagem.parametros);
    },
    baixarMidia: async (provedorMidiaId) => {
        const midia = midiasDisponiveis.get(provedorMidiaId);

        if (!midia) {
            throw new Error("Mídia não encontrada.");
        }

        return midia;
    },
    webhook: {
        limite_corpo_bytes: LIMITE_CORPO_BYTES,
        conferir: () => true,
        interpretar: (corpo) => {
            const { data } = esquemaWebhook.safeParse(corpo);

            return data ? [data] : [];
        },
        confirmar: () => null,
    },
};
