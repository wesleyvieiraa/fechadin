import { type LinkTelegram, PermissaoAdmin, type SituacaoTelegram } from "@fechadin/shared";
import { eq, isNotNull } from "drizzle-orm";

import { logger } from "../../config/logger";
import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import { administradores } from "../../db/schema";
import { ErroTelegram } from "../../integracoes/telegram/telegram";
import { provedorTelegram } from "../../integracoes/telegram/telegram.fabrica";
import { gerarToken } from "../../utils/seguranca";
import * as AdministradorUtil from "../autenticacao-admin/administrador.util";

const PREFIXO_VINCULO = "telegram:vinculo:";
const VALIDADE_VINCULO_MINUTOS = 15;
const COMANDO_INICIO = "/start ";

export type AlertaTelegram = { titulo: string; mensagem: string };

export const buscarSituacao = async (administradorId: string): Promise<SituacaoTelegram> => {
    const [administrador] = await db
        .select({ telegram_chat_id: administradores.telegram_chat_id })
        .from(administradores)
        .where(eq(administradores.id, administradorId));

    return { configurado: provedorTelegram.configurado(), conectado: Boolean(administrador?.telegram_chat_id) };
};

/** Link que abre o bot já com um código de uso único que identifica o administrador. */
export const criarLink = async (administradorId: string): Promise<LinkTelegram> => {
    const nomeBot = await provedorTelegram.buscarNomeBot();
    // O Telegram aceita até 64 caracteres no parâmetro `start`, só letras, números, `_` e `-`.
    const codigo = gerarToken().slice(0, 40);

    await redis.set(`${PREFIXO_VINCULO}${codigo}`, administradorId, "EX", VALIDADE_VINCULO_MINUTOS * 60);

    return { link: `https://t.me/${nomeBot}?start=${codigo}`, validade_minutos: VALIDADE_VINCULO_MINUTOS };
};

const vincular = async (chatId: string, texto: string) => {
    const administradorId = await redis.getdel(`${PREFIXO_VINCULO}${texto.slice(COMANDO_INICIO.length).trim()}`);
    const administrador = administradorId ? await AdministradorUtil.buscarLogado(administradorId) : undefined;

    if (!administrador?.permissoes.includes(PermissaoAdmin.ALERTAS_RECEBER)) {
        return;
    }

    await db.update(administradores).set({ telegram_chat_id: chatId }).where(eq(administradores.id, administrador.id));

    try {
        await provedorTelegram.enviarMensagem(
            chatId,
            `✅ Pronto, ${administrador.nome}. Os alertas do FechaDin vão chegar aqui.`,
        );
    } catch {
        // A conexão já foi gravada; a confirmação no Telegram é só cortesia.
    }
};

/**
 * Lê o que o bot recebeu e conecta quem mandou um código válido. Trata todas as mensagens pendentes, porque confirmar a
 * leitura as descarta no Telegram.
 */
export const processarVinculos = async () => {
    const atualizacoes = await provedorTelegram.buscarAtualizacoes();

    if (atualizacoes.length === 0) {
        return;
    }

    for (const { chat_id, privado, texto } of atualizacoes) {
        if (privado && texto.startsWith(COMANDO_INICIO)) {
            await vincular(chat_id, texto);
        }
    }

    await provedorTelegram.buscarAtualizacoes(
        Math.max(...atualizacoes.map((atualizacao) => atualizacao.atualizacao_id)) + 1,
    );
};

export const desvincular = async (administradorId: string) => {
    await db.update(administradores).set({ telegram_chat_id: null }).where(eq(administradores.id, administradorId));
};

/** Lança `ErroTelegram` 422 quando o administrador ainda não conectou o Telegram. */
export const enviarTeste = async (administradorId: string) => {
    const [administrador] = await db
        .select({ telegram_chat_id: administradores.telegram_chat_id })
        .from(administradores)
        .where(eq(administradores.id, administradorId));

    if (!administrador?.telegram_chat_id) {
        throw new ErroTelegram(422, "Conecte o seu Telegram antes de testar.");
    }

    await provedorTelegram.enviarMensagem(
        administrador.telegram_chat_id,
        "✅ FechaDin: teste de alerta. É por aqui que os alertas do sistema vão chegar.",
    );
};

const montarTexto = (alertas: AlertaTelegram[]) => {
    return ["FechaDin", ...alertas.map(({ titulo, mensagem }) => `🚨 ${titulo}\n${mensagem}`)].join("\n\n");
};

/**
 * Manda os alertas a cada administrador com Telegram conectado e a permissão de receber. Falha de um não impede os
 * outros; devolve quantos receberam.
 */
export const enviarAlertas = async (alertas: AlertaTelegram[]): Promise<number> => {
    if (alertas.length === 0 || !provedorTelegram.configurado()) {
        return 0;
    }

    const conectados = await db
        .select({ id: administradores.id, telegram_chat_id: administradores.telegram_chat_id })
        .from(administradores)
        .where(isNotNull(administradores.telegram_chat_id));
    const texto = montarTexto(alertas);
    let entregues = 0;

    for (const { id, telegram_chat_id } of conectados) {
        const administrador = await AdministradorUtil.buscarLogado(id);

        if (!administrador?.permissoes.includes(PermissaoAdmin.ALERTAS_RECEBER)) {
            continue;
        }

        try {
            await provedorTelegram.enviarMensagem(telegram_chat_id!, texto);
            entregues++;
        } catch (erro) {
            logger.warn({ administrador_id: id, erro: (erro as Error).message }, "alerta não entregue no Telegram");
        }
    }

    return entregues;
};
