import { type AtualizacaoTelegram, ErroTelegram, type ProvedorTelegram } from "./telegram";

export const NOME_BOT_FALSO = "fechadin_teste_bot";

/** Estado do bot falso; os testes mexem direto aqui. */
export const telegramFalso = {
    configurado: true,
    atualizacoes: [] as AtualizacaoTelegram[],
    enviadas: [] as { chat_id: string; texto: string }[],
    /** Conversas que recusam mensagens, como quem bloqueou o bot. */
    recusados: new Set<string>(),
};

export const limparTelegramFalso = () => {
    telegramFalso.configurado = true;
    telegramFalso.atualizacoes = [];
    telegramFalso.enviadas = [];
    telegramFalso.recusados.clear();
};

const garantirConfigurado = () => {
    if (!telegramFalso.configurado) {
        throw new ErroTelegram(422, "O bot do Telegram não está configurado no servidor.");
    }
};

export const provedorTelegramFalso: ProvedorTelegram = {
    configurado: () => telegramFalso.configurado,

    buscarNomeBot: async () => {
        garantirConfigurado();

        return NOME_BOT_FALSO;
    },

    buscarAtualizacoes: async (offset) => {
        garantirConfigurado();

        if (offset) {
            telegramFalso.atualizacoes = telegramFalso.atualizacoes.filter(
                (atualizacao) => atualizacao.atualizacao_id >= offset,
            );
        }

        return [...telegramFalso.atualizacoes];
    },

    enviarMensagem: async (chatId, texto) => {
        garantirConfigurado();

        if (telegramFalso.recusados.has(chatId)) {
            throw new ErroTelegram(502, "O Telegram recusou o pedido: Forbidden: bot was blocked by the user");
        }

        telegramFalso.enviadas.push({ chat_id: chatId, texto });
    },
};
