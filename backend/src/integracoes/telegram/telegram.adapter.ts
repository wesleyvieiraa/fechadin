import { z } from "zod";

import { env } from "../../config/env";
import { type AtualizacaoTelegram, ErroTelegram, type ProvedorTelegram } from "./telegram";

const URL_BASE = "https://api.telegram.org";
const TEMPO_LIMITE_MS = 10_000;
/** O Telegram aceita 4096 unidades UTF-16; a folga cobre os emojis. */
const LIMITE_CARACTERES = 4_000;

const esquemaResposta = z.object({ ok: z.boolean(), result: z.unknown(), description: z.string().optional() });

const esquemaAtualizacoes = z.array(
    z.object({
        update_id: z.number(),
        message: z
            .object({
                chat: z.object({ id: z.union([z.number(), z.string()]), type: z.string() }),
                text: z.string().optional(),
            })
            .optional(),
    }),
);

let nomeBot: string | null = null;

/** O token vai na URL: nenhum erro do `fetch` sai daqui, porque a mensagem dele levaria o token para o log. */
const chamar = async (metodo: string, dados: Record<string, unknown> = {}): Promise<unknown> => {
    if (!env.TELEGRAM_BOT_TOKEN) {
        throw new ErroTelegram(422, "O bot do Telegram não está configurado no servidor.");
    }

    let resposta: Response;

    try {
        resposta = await fetch(`${URL_BASE}/bot${env.TELEGRAM_BOT_TOKEN}/${metodo}`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(dados),
            signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
        });
    } catch {
        throw new ErroTelegram(502, "Não foi possível falar com o Telegram.");
    }

    const corpo = esquemaResposta.safeParse(await resposta.json().catch(() => null));

    if (!resposta.ok || !corpo.success || !corpo.data.ok) {
        const motivo = (corpo.success && corpo.data.description) || `erro ${resposta.status}`;

        throw new ErroTelegram(502, `O Telegram recusou o pedido: ${motivo}`);
    }

    return corpo.data.result;
};

export const provedorTelegramBot: ProvedorTelegram = {
    configurado: () => Boolean(env.TELEGRAM_BOT_TOKEN),

    buscarNomeBot: async () => {
        if (!nomeBot) {
            const bot = z.object({ username: z.string() }).parse(await chamar("getMe"));

            nomeBot = bot.username;
        }

        return nomeBot;
    },

    buscarAtualizacoes: async (offset) => {
        const atualizacoes = esquemaAtualizacoes.parse(await chamar("getUpdates", offset ? { offset } : {}));

        return atualizacoes.flatMap(({ update_id, message }): AtualizacaoTelegram[] => {
            return message
                ? [
                      {
                          atualizacao_id: update_id,
                          chat_id: String(message.chat.id),
                          privado: message.chat.type === "private",
                          texto: message.text ?? "",
                      },
                  ]
                : [{ atualizacao_id: update_id, chat_id: "", privado: false, texto: "" }];
        });
    },

    enviarMensagem: async (chatId, texto) => {
        await chamar("sendMessage", { chat_id: chatId, text: texto.slice(0, LIMITE_CARACTERES) });
    },
};
