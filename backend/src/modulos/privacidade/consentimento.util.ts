import { DOCUMENTOS_LEGAIS, type DocumentoLegal, VERSOES_DOCUMENTO } from "@fechadin/shared";
import { and, eq, inArray } from "drizzle-orm";

import { type Db, db, type Transacao } from "../../db/conexao";
import { consentimentos, usuarios } from "../../db/schema";

/** De onde veio o aceite: IP da requisição ou, no WhatsApp, id da mensagem. */
export type OrigemAceite = { ip: string } | { message_id: string };

/** Grava o aceite da versão publicada de cada documento informado. */
export const registrar = async (
    transacao: Db | Transacao,
    usuarioId: string,
    origem: OrigemAceite,
    documentos: readonly DocumentoLegal[] = DOCUMENTOS_LEGAIS,
) => {
    if (documentos.length === 0) {
        return;
    }

    await transacao.insert(consentimentos).values(
        documentos.map((tipo) => ({
            usuario_id: usuarioId,
            tipo,
            versao_documento: VERSOES_DOCUMENTO[tipo],
            ...origem,
        })),
    );
};

/** Documentos cuja versão publicada o usuário ainda não aceitou, na ordem de `DOCUMENTOS_LEGAIS`. */
export const listarPendentes = async (transacao: Db | Transacao, usuarioId: string): Promise<DocumentoLegal[]> => {
    const aceites = await transacao
        .selectDistinct({ tipo: consentimentos.tipo, versao_documento: consentimentos.versao_documento })
        .from(consentimentos)
        .where(and(eq(consentimentos.usuario_id, usuarioId), inArray(consentimentos.tipo, [...DOCUMENTOS_LEGAIS])));

    return DOCUMENTOS_LEGAIS.filter(
        (tipo) =>
            !aceites.some((aceite) => aceite.tipo === tipo && aceite.versao_documento === VERSOES_DOCUMENTO[tipo]),
    );
};

/** Aceita só o que está pendente: repetir o pedido não grava outra linha. */
export const aceitarPendentes = (usuarioId: string, ip: string) => {
    return db.transaction(async (transacao) => {
        // Trava o usuário para dois pedidos ao mesmo tempo não gravarem o aceite duas vezes.
        await transacao.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.id, usuarioId)).for("update");

        await registrar(transacao, usuarioId, { ip }, await listarPendentes(transacao, usuarioId));
    });
};
