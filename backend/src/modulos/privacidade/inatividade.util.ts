import { PapelUsuario, StatusAssinatura } from "@fechadin/shared";
import { and, eq, isNull, lte, or, sql } from "drizzle-orm";

import { db, type Transacao } from "../../db/conexao";
import { empresas, usuarios } from "../../db/schema";
import { MENSALIDADE } from "../assinaturas/assinatura-sql.util";

const MILISSEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

export const DIAS_SEM_USO_EXCLUSAO = 90;
export const DIAS_AVISO_ANTES = 7;

/**
 * Último sinal de uso da empresa: login na plataforma, mensagem recebida no WhatsApp ou, sem nenhum dos dois, o
 * cadastro. A sessão de suporte do admin não entra nos registros de acesso e não conta.
 */
const ULTIMA_ATIVIDADE = sql<Date>`greatest(
    "empresas"."criado_em",
    (select max("registros_acesso"."criado_em") from "registros_acesso" where "registros_acesso"."empresa_id" = "empresas"."id"),
    (select "conversas"."ultima_mensagem_em" from "conversas" where "conversas"."empresa_id" = "empresas"."id")
)`;

/**
 * Assinatura que está sendo paga (ou foi dada de cortesia pelo suporte): a conta nunca sai por inatividade. Os nomes
 * vão qualificados à mão porque o Drizzle tira a tabela das colunas quando a consulta tem uma só no `from`.
 */
const TEM_ASSINATURA_PAGA = sql<boolean>`exists (
    select 1 from "assinaturas"
    inner join "plano_versoes" on "plano_versoes"."id" = "assinaturas"."plano_versao_id"
    where "assinaturas"."empresa_id" = "empresas"."id"
        and "assinaturas"."status" in (${StatusAssinatura.ATIVA}, ${StatusAssinatura.EM_ATRASO})
        and ("assinaturas"."cortesia" or ${MENSALIDADE} > 0)
)`;

const subtrairDias = (data: Date, dias: number) => new Date(data.getTime() - dias * MILISSEGUNDOS_POR_DIA);

/** Conta de recebimento aberta: o dinheiro dela só é alcançado por aqui, então a empresa não sai sozinha. */
const TEM_CONTA_PAGAMENTO = sql<boolean>`exists (
    select 1 from "contas_pagamento" where "contas_pagamento"."empresa_id" = "empresas"."id"
)`;

/** Dia em que a conta avisada pode ser excluída: 90 dias sem uso e pelo menos 7 dias depois do aviso. */
export const calcularExclusao = (ultimaAtividade: Date, avisadaEm: Date): Date => {
    const fimPrazo = ultimaAtividade.getTime() + DIAS_SEM_USO_EXCLUSAO * MILISSEGUNDOS_POR_DIA;
    const fimAviso = avisadaEm.getTime() + DIAS_AVISO_ANTES * MILISSEGUNDOS_POR_DIA;

    return new Date(Math.max(fimPrazo, fimAviso));
};

type Situacao = { avisar: string[]; excluir: string[] };

/**
 * Empresas sem assinatura paga e sem uso há 83 dias ou mais. Quem ainda não foi avisado desde o último uso entra
 * em `avisar`; quem foi avisado e já passou do prazo de `calcularExclusao` entra em `excluir`.
 */
export const listar = async (agora: Date): Promise<Situacao> => {
    const inativas = await db
        .select({
            id: empresas.id,
            ultima_atividade: ULTIMA_ATIVIDADE.mapWith((valor: string | Date) => new Date(valor)),
            inatividade_avisada_em: empresas.inatividade_avisada_em,
        })
        .from(empresas)
        .where(
            and(
                sql`${ULTIMA_ATIVIDADE} <= ${subtrairDias(agora, DIAS_SEM_USO_EXCLUSAO - DIAS_AVISO_ANTES).toISOString()}`,
                sql`not ${TEM_ASSINATURA_PAGA}`,
                sql`not ${TEM_CONTA_PAGAMENTO}`,
            ),
        );
    const situacao: Situacao = { avisar: [], excluir: [] };

    for (const { id, ultima_atividade, inatividade_avisada_em } of inativas) {
        if (!inatividade_avisada_em || inatividade_avisada_em <= ultima_atividade) {
            situacao.avisar.push(id);
        } else if (calcularExclusao(ultima_atividade, inatividade_avisada_em) <= agora) {
            situacao.excluir.push(id);
        }
    }

    return situacao;
};

/**
 * Marca o aviso; devolve `false` quando outra execução já marcou depois do último uso, para o aviso não sair duas
 * vezes.
 */
export const marcarAviso = async (empresaId: string, agora: Date): Promise<boolean> => {
    const marcadas = await db
        .update(empresas)
        .set({ inatividade_avisada_em: agora })
        .where(
            and(
                eq(empresas.id, empresaId),
                or(isNull(empresas.inatividade_avisada_em), lte(empresas.inatividade_avisada_em, ULTIMA_ATIVIDADE)),
            ),
        )
        .returning({ id: empresas.id });

    return marcadas.length > 0;
};

/** Dados do aviso; `null` quando a conta não existe mais ou voltou a ser usada depois do aviso. */
export const buscarAviso = async (empresaId: string) => {
    const [empresa] = await db
        .select({
            wa_id: empresas.wa_id,
            dono_email: usuarios.email,
            ultima_atividade: ULTIMA_ATIVIDADE.mapWith((valor: string | Date) => new Date(valor)),
            inatividade_avisada_em: empresas.inatividade_avisada_em,
        })
        .from(empresas)
        .innerJoin(usuarios, and(eq(usuarios.empresa_id, empresas.id), eq(usuarios.papel, PapelUsuario.DONO)))
        .where(eq(empresas.id, empresaId));

    if (!empresa?.inatividade_avisada_em || empresa.inatividade_avisada_em <= empresa.ultima_atividade) {
        return null;
    }

    return {
        wa_id: empresa.wa_id,
        dono_email: empresa.dono_email,
        excluida_em: calcularExclusao(empresa.ultima_atividade, empresa.inatividade_avisada_em),
    };
};

/**
 * Confere de novo, com a empresa travada, que ela continua sem uso e sem assinatura paga; só então pode ser
 * excluída.
 */
export const continuaInativa = async (transacao: Transacao, empresaId: string, agora: Date): Promise<boolean> => {
    const [empresa] = await transacao
        .select({
            ultima_atividade: ULTIMA_ATIVIDADE.mapWith((valor: string | Date) => new Date(valor)),
            inatividade_avisada_em: empresas.inatividade_avisada_em,
            tem_assinatura_paga: TEM_ASSINATURA_PAGA,
            tem_conta_pagamento: TEM_CONTA_PAGAMENTO,
        })
        .from(empresas)
        .where(eq(empresas.id, empresaId))
        .for("update", { of: empresas });

    return Boolean(
        empresa?.inatividade_avisada_em &&
        !empresa.tem_assinatura_paga &&
        !empresa.tem_conta_pagamento &&
        empresa.inatividade_avisada_em > empresa.ultima_atividade &&
        calcularExclusao(empresa.ultima_atividade, empresa.inatividade_avisada_em) <= agora,
    );
};
