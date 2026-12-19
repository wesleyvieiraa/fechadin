import { eq } from "drizzle-orm";

import { db, type Transacao } from "../../db/conexao";
import { assinaturas, empresas } from "../../db/schema";
import * as InatividadeUtil from "./inatividade.util";

const excluirNaTransacao = async (transacao: Transacao, empresaId: string): Promise<string | null> => {
    const [assinatura] = await transacao
        .select({ provedor_assinatura_id: assinaturas.provedor_assinatura_id })
        .from(assinaturas)
        .where(eq(assinaturas.empresa_id, empresaId))
        .for("update");

    await transacao.delete(empresas).where(eq(empresas.id, empresaId));

    return assinatura?.provedor_assinatura_id ?? null;
};

/**
 * Apaga a empresa e, em cascata, o que é dela no banco; as faturas ficam, sem a empresa. Devolve a cobrança
 * recorrente que ainda precisa ser encerrada no provedor.
 */
export const excluir = (empresaId: string): Promise<string | null> => {
    return db.transaction((transacao) => excluirNaTransacao(transacao, empresaId));
};

/**
 * Mesmo efeito de `excluir`, só se a empresa ainda estiver sem uso e sem assinatura paga. Devolve `{ excluida:
 * false }` quando ela voltou a ser usada.
 */
export const excluirSeInativa = (empresaId: string, agora: Date) => {
    return db.transaction(async (transacao) => {
        if (!(await InatividadeUtil.continuaInativa(transacao, empresaId, agora))) {
            return { excluida: false, provedor_assinatura_id: null };
        }

        return { excluida: true, provedor_assinatura_id: await excluirNaTransacao(transacao, empresaId) };
    });
};
