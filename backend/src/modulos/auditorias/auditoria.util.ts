import {
    AREAS_AUDITORIA,
    type AreaAuditoria,
    ENTIDADES_AREA_AUDITORIA,
    EntidadeAuditoria,
    type FiltrosAuditorias,
    type ListaAuditorias,
    NOMES_TAREFA_IA,
} from "@fechadin/shared";
import { and, asc, desc, eq, inArray, or, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { type Db, db, type Transacao } from "../../db/conexao";
import {
    administradores,
    atendimentos,
    auditorias,
    empresas,
    faturas,
    iaModelos,
    iaPrompts,
    pedidosTitular,
    perfisAcesso,
    planos,
} from "../../db/schema";
import { contemTexto, paginar } from "../../utils/paginacao";

type NovaAuditoria = Pick<typeof auditorias.$inferInsert, "acao" | "entidade" | "entidade_id" | "antes" | "depois"> & {
    administrador_id: string;
    ip: string;
};

/** Insere o registro de uma ação do admin; chame na mesma transação da escrita auditada. */
export const registrar = async (transacao: Db | Transacao, auditoria: NovaAuditoria) => {
    await transacao.insert(auditorias).values(auditoria);
};

const alvoAdministrador = alias(administradores, "alvo_administrador");
const empresaFatura = alias(empresas, "empresa_fatura");
const empresaPedido = alias(empresas, "empresa_pedido");
const empresaAtendimento = alias(empresas, "empresa_atendimento");

const COLUNAS_ORDENACAO = { criado_em: auditorias.criado_em };

const condicaoArea = (area: AreaAuditoria): SQL | undefined => {
    return area === "todas" ? undefined : inArray(auditorias.entidade, ENTIDADES_AREA_AUDITORIA[area]);
};

/** Nome da tarefa de IA a partir da chave, em SQL, para a busca achar o texto exibido. */
const nomearTarefa = (chave: SQL) => {
    const casos = Object.entries(NOMES_TAREFA_IA).map(([tarefa, nome]) => sql`when ${tarefa} then ${nome}`);

    return sql`case ${chave} ${sql.join(casos, sql` `)} end`;
};

/** Nome do registro afetado; cai no `nome` gravado em antes/depois quando a linha já foi excluída. */
const montarNomeAlvo = () => {
    const tarefaGravada = sql`coalesce(${auditorias.depois}->>'tarefa', ${auditorias.antes}->>'tarefa')`;

    return sql<string | null>`coalesce(
        ${empresas.nome},
        ${empresaFatura.nome} || ' - ' || ${faturas.descricao},
        'Pedido de titular - ' || ${empresaPedido.nome},
        'Atendimento - ' || ${empresaAtendimento.nome},
        ${planos.nome},
        ${alvoAdministrador.nome},
        ${perfisAcesso.nome},
        ${iaModelos.modelo},
        ${nomearTarefa(sql`${iaPrompts.tarefa}::text`)} || ' - versão ' || ${iaPrompts.versao},
        case when ${auditorias.entidade} = ${EntidadeAuditoria.IA_TAREFAS} then ${nomearTarefa(tarefaGravada)} end,
        ${auditorias.antes}->>'nome',
        ${auditorias.depois}->>'nome',
        ${auditorias.depois}->>'codigo',
        ${auditorias.antes}->>'codigo'
    )`;
};

/** Junta a linha da tabela afetada só quando a entidade do registro é aquela tabela. */
const naEntidade = (entidade: EntidadeAuditoria, id: Parameters<typeof eq>[0]) => {
    return and(eq(auditorias.entidade, entidade), eq(id, auditorias.entidade_id));
};

const resumir = async (): Promise<Record<AreaAuditoria, number>> => {
    const [contagens] = await db
        .select(
            Object.fromEntries(
                AREAS_AUDITORIA.map((area) => [
                    area,
                    sql<number>`count(*) filter (where ${condicaoArea(area) ?? sql`true`})`.mapWith(Number),
                ]),
            ) as Record<AreaAuditoria, SQL<number>>,
        )
        .from(auditorias);

    return contagens as Record<AreaAuditoria, number>;
};

/** Ações dos administradores, da mais recente para a mais antiga por padrão. */
export const listar = async (filtros: FiltrosAuditorias): Promise<ListaAuditorias> => {
    const ordenar = filtros.direcao === "asc" ? asc : desc;
    const nomeAlvo = montarNomeAlvo();
    const consulta = db
        .select({
            id: auditorias.id,
            acao: auditorias.acao,
            entidade: auditorias.entidade,
            entidade_id: auditorias.entidade_id,
            alvo_nome: nomeAlvo,
            empresa_id: sql<
                string | null
            >`coalesce(${empresas.id}, ${empresaFatura.id}, ${empresaPedido.id}, ${empresaAtendimento.id})`,
            administrador_id: auditorias.administrador_id,
            administrador_nome: administradores.nome,
            antes: auditorias.antes,
            depois: auditorias.depois,
            ip: auditorias.ip,
            criado_em: auditorias.criado_em,
        })
        .from(auditorias)
        .leftJoin(administradores, eq(administradores.id, auditorias.administrador_id))
        .leftJoin(empresas, naEntidade(EntidadeAuditoria.EMPRESAS, empresas.id))
        .leftJoin(faturas, naEntidade(EntidadeAuditoria.FATURAS, faturas.id))
        .leftJoin(empresaFatura, eq(empresaFatura.id, faturas.empresa_id))
        .leftJoin(planos, naEntidade(EntidadeAuditoria.PLANOS, planos.id))
        .leftJoin(alvoAdministrador, naEntidade(EntidadeAuditoria.ADMINISTRADORES, alvoAdministrador.id))
        .leftJoin(perfisAcesso, naEntidade(EntidadeAuditoria.PERFIS_ACESSO, perfisAcesso.id))
        .leftJoin(iaModelos, naEntidade(EntidadeAuditoria.IA_MODELOS, iaModelos.id))
        .leftJoin(iaPrompts, naEntidade(EntidadeAuditoria.IA_PROMPTS, iaPrompts.id))
        .leftJoin(pedidosTitular, naEntidade(EntidadeAuditoria.PEDIDOS_TITULAR, pedidosTitular.id))
        .leftJoin(empresaPedido, eq(empresaPedido.id, pedidosTitular.empresa_id))
        .leftJoin(atendimentos, naEntidade(EntidadeAuditoria.ATENDIMENTOS, atendimentos.id))
        .leftJoin(empresaAtendimento, eq(empresaAtendimento.id, atendimentos.empresa_id))
        .where(
            and(
                condicaoArea(filtros.area),
                or(
                    contemTexto(administradores.nome, filtros.busca),
                    contemTexto(nomeAlvo, filtros.busca),
                    contemTexto(auditorias.ip, filtros.busca),
                ),
            ),
        )
        .orderBy(ordenar(COLUNAS_ORDENACAO[filtros.ordenar_por]), ordenar(auditorias.id))
        .$dynamic();

    const [pagina, contagens] = await Promise.all([paginar(consulta, filtros), resumir()]);

    return {
        ...pagina,
        data: pagina.data.map((auditoria) => ({ ...auditoria, criado_em: auditoria.criado_em.toISOString() })),
        contagens,
    };
};
