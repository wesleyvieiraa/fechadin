import { lt } from "drizzle-orm";

import { db } from "../../db/conexao";
import { registrosAcesso } from "../../db/schema";

const MESES_GUARDADOS = 6;

type NovoRegistroAcesso = {
    empresa_id: string;
    usuario_id: string;
    ip: string;
    user_agent: string | null;
};

export const registrar = async (registro: NovoRegistroAcesso) => {
    await db.insert(registrosAcesso).values(registro);
};

/** Primeiro instante que ainda é guardado. */
export const calcularLimite = (agora: Date): Date => {
    const limite = new Date(agora);

    limite.setUTCMonth(limite.getUTCMonth() - MESES_GUARDADOS);

    return limite;
};

/** Apaga, em todas as empresas, os registros com mais de 6 meses; devolve quantos saíram. */
export const limpar = async (agora = new Date()): Promise<number> => {
    const removidos = await db
        .delete(registrosAcesso)
        .where(lt(registrosAcesso.criado_em, calcularLimite(agora)))
        .returning({ id: registrosAcesso.id });

    return removidos.length;
};
