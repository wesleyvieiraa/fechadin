import type { CaixaNotificacoesAdmin, NotificacaoAdmin, TipoNotificacaoAdmin } from "@fechadin/shared";
import { count, desc, eq, isNull } from "drizzle-orm";

import { db } from "../../db/conexao";
import { notificacoesAdmin } from "../../db/schema";
import * as TempoRealUtil from "../../tempo-real/tempo-real.util";
import { ErroApi } from "../../utils/erros";
import * as TelegramAlertaUtil from "./telegram-alerta.util";

const LIMITE_CAIXA = 30;

type NovaNotificacao = Pick<NotificacaoAdmin, "tipo" | "titulo" | "mensagem" | "dados"> & {
    tipo: TipoNotificacaoAdmin;
    /** Identifica o fato: a mesma chave nunca gera duas notificações. */
    chave: string;
};

const montar = (registro: typeof notificacoesAdmin.$inferSelect): NotificacaoAdmin => ({
    id: registro.id,
    tipo: registro.tipo,
    titulo: registro.titulo,
    mensagem: registro.mensagem,
    dados: registro.dados,
    lida_em: registro.lida_em?.toISOString() ?? null,
    criado_em: registro.criado_em.toISOString(),
});

/**
 * Grava as notificações novas e avisa o admin em tempo real e no Telegram; as que já existiam (mesma chave) são
 * ignoradas. Devolve só as criadas.
 */
export const registrar = async (novas: NovaNotificacao[]): Promise<NotificacaoAdmin[]> => {
    if (novas.length === 0) {
        return [];
    }

    const criadas = (await db.insert(notificacoesAdmin).values(novas).onConflictDoNothing().returning()).map(montar);

    for (const notificacao of criadas) {
        TempoRealUtil.emitirParaAdmin("notificacao.criada", { notificacao_id: notificacao.id });
    }

    await TelegramAlertaUtil.enviarAlertas(criadas);

    return criadas;
};

export const listar = async (): Promise<CaixaNotificacoesAdmin> => {
    const [notificacoes, [naoLidas]] = await Promise.all([
        db.select().from(notificacoesAdmin).orderBy(desc(notificacoesAdmin.criado_em)).limit(LIMITE_CAIXA),
        db.select({ total: count() }).from(notificacoesAdmin).where(isNull(notificacoesAdmin.lida_em)),
    ]);

    return { notificacoes: notificacoes.map(montar), nao_lidas: naoLidas!.total };
};

/** Lança `ErroApi` 404 quando a notificação não existe; marcar de novo não muda a data. */
export const marcarLida = async (notificacaoId: string) => {
    const [notificacao] = await db
        .select({ lida_em: notificacoesAdmin.lida_em })
        .from(notificacoesAdmin)
        .where(eq(notificacoesAdmin.id, notificacaoId));

    if (!notificacao) {
        throw new ErroApi(404, "Notificação não encontrada.");
    }

    if (!notificacao.lida_em) {
        await db.update(notificacoesAdmin).set({ lida_em: new Date() }).where(eq(notificacoesAdmin.id, notificacaoId));
    }

    return listar();
};

export const marcarTodasLidas = async () => {
    await db.update(notificacoesAdmin).set({ lida_em: new Date() }).where(isNull(notificacoesAdmin.lida_em));

    return listar();
};
