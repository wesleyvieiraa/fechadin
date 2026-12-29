import { and, eq } from "drizzle-orm";

import { db } from "../../db/conexao";
import { eventosWebhook } from "../../db/schema";

/** Guarda o aviso e devolve o id; o repetido devolve o id do primeiro. */
export const gravar = async (
    provedor: string,
    eventoId: string,
    conteudo: unknown,
    contaPagamentoId: string | null = null,
): Promise<string> => {
    const [novo] = await db
        .insert(eventosWebhook)
        .values({ provedor, evento_id: eventoId, conteudo, conta_pagamento_id: contaPagamentoId })
        .onConflictDoNothing()
        .returning({ id: eventosWebhook.id });

    if (novo) {
        return novo.id;
    }

    const [existente] = await db
        .select({ id: eventosWebhook.id })
        .from(eventosWebhook)
        .where(and(eq(eventosWebhook.provedor, provedor), eq(eventosWebhook.evento_id, eventoId)));

    return existente!.id;
};

/** `undefined` quando o aviso saiu junto com a conta que o mandou. */
export const buscar = async (eventoWebhookId: string) => {
    const [evento] = await db
        .select({ conteudo: eventosWebhook.conteudo, conta_pagamento_id: eventosWebhook.conta_pagamento_id })
        .from(eventosWebhook)
        .where(eq(eventosWebhook.id, eventoWebhookId));

    return evento;
};

export const marcarProcessado = async (eventoWebhookId: string) => {
    await db.update(eventosWebhook).set({ processado_em: new Date() }).where(eq(eventosWebhook.id, eventoWebhookId));
};
