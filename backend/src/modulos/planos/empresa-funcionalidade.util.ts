import {
    ChaveFuncionalidade,
    type CondicoesPlano,
    type DadosFuncionalidadesEmpresa,
    LimiteFuncionalidade,
} from "@fechadin/shared";
import { eq } from "drizzle-orm";

import type { Db, Transacao } from "../../db/conexao";
import { empresaFuncionalidades, funcionalidades } from "../../db/schema";

const CHAVES_MODULO = Object.values(ChaveFuncionalidade);
const CHAVES_LIMITE = Object.values(LimiteFuncionalidade);

const ehLimite = (chave: string): chave is LimiteFuncionalidade => {
    return (CHAVES_LIMITE as string[]).includes(chave);
};

/** O que a empresa tem de diferente do plano. */
export const buscar = async (transacao: Db | Transacao, empresaId: string): Promise<DadosFuncionalidadesEmpresa> => {
    const registros = await transacao
        .select({
            chave: funcionalidades.chave,
            liberada: empresaFuncionalidades.liberada,
            limite: empresaFuncionalidades.limite,
        })
        .from(empresaFuncionalidades)
        .innerJoin(funcionalidades, eq(funcionalidades.id, empresaFuncionalidades.funcionalidade_id))
        .where(eq(empresaFuncionalidades.empresa_id, empresaId));
    const sobreposicoes: DadosFuncionalidadesEmpresa = { funcionalidades: {}, limites: {} };

    for (const { chave, liberada, limite } of registros) {
        if (ehLimite(chave)) {
            sobreposicoes.limites[chave] = limite;
        } else {
            sobreposicoes.funcionalidades[chave] = liberada;
        }
    }

    return sobreposicoes;
};

/** Condições do plano com as mudanças da empresa por cima. */
export const aplicar = (
    plano: CondicoesPlano,
    { funcionalidades: modulos, limites }: DadosFuncionalidadesEmpresa,
): CondicoesPlano => {
    const { orcamentos_por_dia = plano.orcamentos_por_dia, orcamentos_por_mes = plano.orcamentos_por_mes } = limites;

    return {
        orcamentos_por_dia,
        orcamentos_por_mes,
        funcionalidades: CHAVES_MODULO.filter((chave) => modulos[chave] ?? plano.funcionalidades.includes(chave)),
    };
};

/** Troca todas as mudanças da empresa pelas informadas. */
export const salvar = async (transacao: Transacao, empresaId: string, dados: DadosFuncionalidadesEmpresa) => {
    const cadastradas = await transacao
        .select({ id: funcionalidades.id, chave: funcionalidades.chave })
        .from(funcionalidades);
    const registros = cadastradas.flatMap(({ id, chave }) => {
        const valor = ehLimite(chave) ? dados.limites[chave] : dados.funcionalidades[chave];

        return valor === undefined
            ? []
            : [
                  {
                      empresa_id: empresaId,
                      funcionalidade_id: id,
                      liberada: valor !== false,
                      limite: typeof valor === "number" ? valor : null,
                  },
              ];
    });

    await transacao.delete(empresaFuncionalidades).where(eq(empresaFuncionalidades.empresa_id, empresaId));

    if (registros.length > 0) {
        await transacao.insert(empresaFuncionalidades).values(registros);
    }
};
