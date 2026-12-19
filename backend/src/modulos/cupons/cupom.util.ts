import {
    type Cupom,
    type DadosCupom,
    type DadosEdicaoCupom,
    extrairDiaBrasilia,
    type FiltrosCupons,
    type FiltrosUsosCupom,
    type ListaCupons,
    SITUACOES_CUPOM,
    type SituacaoCupom,
    type UsoCupom,
} from "@fechadin/shared";
import { and, asc, count, desc, eq, inArray, type SQL, sql } from "drizzle-orm";

import { type Db, db, type Transacao } from "../../db/conexao";
import { assinaturas, cupomUsos, cupons, empresas, planos } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import { contemTexto, paginar } from "../../utils/paginacao";

export type CupomGravado = typeof cupons.$inferSelect;

/** Com a tabela escrita por extenso: numa consulta de uma tabela só, o Drizzle omite o nome dela na coluna. */
const USOS = sql<number>`(select count(*) from cupom_usos where cupom_usos.cupom_id = cupons.id)`.mapWith(Number);

/** Condição SQL de cada situação, com o dia de hoje no horário de Brasília. */
const montarCondicoes = (hoje: string): Record<SituacaoCupom | "todas", SQL | undefined> => {
    const vencido = sql`${cupons.valido_ate} is not null and ${cupons.valido_ate} < ${hoje}`;
    const esgotado = sql`${cupons.limite_usos} is not null and ${USOS} >= ${cupons.limite_usos}`;

    return {
        todas: undefined,
        desativado: eq(cupons.ativo, false),
        vencido: sql`${cupons.ativo} and ${vencido}`,
        esgotado: sql`${cupons.ativo} and not (${vencido}) and ${esgotado}`,
        ativo: sql`${cupons.ativo} and not (${vencido}) and not (${esgotado})`,
    };
};

/** Situação de um cupom já lido, com o total de usos. */
export const obterSituacao = (cupom: CupomGravado, usos: number, hoje = extrairDiaBrasilia(new Date())) => {
    if (!cupom.ativo) {
        return "desativado";
    }

    if (cupom.valido_ate !== null && cupom.valido_ate < hoje) {
        return "vencido";
    }

    return cupom.limite_usos !== null && usos >= cupom.limite_usos ? "esgotado" : "ativo";
};

const converter = (cupom: CupomGravado, usos: number): Cupom => ({
    id: cupom.id,
    codigo: cupom.codigo,
    descricao: cupom.descricao,
    tipo_desconto: cupom.tipo_desconto,
    valor_desconto: cupom.valor_desconto,
    quantidade_faturas: cupom.quantidade_faturas,
    valido_ate: cupom.valido_ate,
    limite_usos: cupom.limite_usos,
    plano_ids: cupom.plano_ids,
    ciclo: cupom.ciclo,
    ativo: cupom.ativo,
    usos,
    situacao: obterSituacao(cupom, usos),
    criado_em: cupom.criado_em.toISOString(),
});

const COLUNAS_ORDENACAO = { codigo: cupons.codigo, criado_em: cupons.criado_em, usos: USOS };

const contar = async (condicoes: Record<SituacaoCupom | "todas", SQL | undefined>) => {
    const [contagens] = await db
        .select(
            Object.fromEntries(
                SITUACOES_CUPOM.map((situacao) => [
                    situacao,
                    sql<number>`count(*) filter (where ${condicoes[situacao] ?? sql`true`})`.mapWith(Number),
                ]),
            ) as Record<SituacaoCupom | "todas", SQL<number>>,
        )
        .from(cupons);

    return contagens as ListaCupons["contagens"];
};

/** Cupons com o total de usos; busca pelo código ou pela descrição. */
export const listar = async (filtros: FiltrosCupons): Promise<ListaCupons> => {
    const ordenar = filtros.direcao === "asc" ? asc : desc;
    const condicoes = montarCondicoes(extrairDiaBrasilia(new Date()));
    const consulta = db
        .select({ cupom: cupons, usos: USOS })
        .from(cupons)
        .where(
            and(
                condicoes[filtros.situacao],
                filtros.busca
                    ? sql`(${contemTexto(cupons.codigo, filtros.busca)} or ${contemTexto(cupons.descricao, filtros.busca)})`
                    : undefined,
            ),
        )
        .orderBy(ordenar(COLUNAS_ORDENACAO[filtros.ordenar_por]), asc(cupons.id))
        .$dynamic();

    const [pagina, contagens] = await Promise.all([paginar(consulta, filtros), contar(condicoes)]);

    return { ...pagina, data: pagina.data.map(({ cupom, usos }) => converter(cupom, usos)), contagens };
};

/** Lança `ErroApi` 404 quando não existe. */
export const buscar = async (transacao: Db | Transacao, cupomId: string): Promise<Cupom> => {
    const [registro] = await transacao.select({ cupom: cupons, usos: USOS }).from(cupons).where(eq(cupons.id, cupomId));

    if (!registro) {
        throw new ErroApi(404, "Cupom não encontrado.");
    }

    return converter(registro.cupom, registro.usos);
};

/** Empresas que usaram o cupom, da mais recente para a mais antiga. */
export const listarUsos = async (cupomId: string, filtros: FiltrosUsosCupom) => {
    await buscar(db, cupomId);

    const consulta = db
        .select({
            id: cupomUsos.id,
            empresa_id: cupomUsos.empresa_id,
            empresa_nome: empresas.nome,
            em_vigor: sql<boolean>`coalesce(${assinaturas.cupom_id} = ${cupomUsos.cupom_id}, false)`,
            criado_em: cupomUsos.criado_em,
        })
        .from(cupomUsos)
        .leftJoin(empresas, eq(empresas.id, cupomUsos.empresa_id))
        .leftJoin(assinaturas, eq(assinaturas.empresa_id, cupomUsos.empresa_id))
        .where(eq(cupomUsos.cupom_id, cupomId))
        .orderBy(desc(cupomUsos.criado_em), desc(cupomUsos.id))
        .$dynamic();

    const pagina = await paginar(consulta, filtros);

    return {
        ...pagina,
        data: pagina.data.map((uso): UsoCupom => ({ ...uso, criado_em: uso.criado_em.toISOString() })),
    };
};

/** Dados do cupom gravados na auditoria. */
export const resumir = (cupom: Cupom) => ({
    codigo: cupom.codigo,
    descricao: cupom.descricao,
    tipo_desconto: cupom.tipo_desconto,
    valor_desconto: cupom.valor_desconto,
    quantidade_faturas: cupom.quantidade_faturas,
    valido_ate: cupom.valido_ate,
    limite_usos: cupom.limite_usos,
    plano_ids: cupom.plano_ids,
    ciclo: cupom.ciclo,
    ativo: cupom.ativo,
});

const garantirPlanos = async (transacao: Transacao, planoIds: string[]) => {
    const unicos = [...new Set(planoIds)];

    if (unicos.length === 0) {
        return unicos;
    }

    const [encontrados] = await transacao.select({ total: count() }).from(planos).where(inArray(planos.id, unicos));

    if (encontrados!.total !== unicos.length) {
        throw new ErroApi(422, "Algum dos planos escolhidos não existe mais. Recarregue a página.");
    }

    return unicos;
};

const montarCamposEditaveis = async (transacao: Transacao, dados: DadosEdicaoCupom) => ({
    descricao: dados.descricao,
    valido_ate: dados.valido_ate || null,
    limite_usos: dados.limite_usos,
    plano_ids: await garantirPlanos(transacao, dados.plano_ids),
    ciclo: dados.ciclo,
});

export const criar = async (transacao: Transacao, dados: DadosCupom) => {
    const [existente] = await transacao.select({ id: cupons.id }).from(cupons).where(eq(cupons.codigo, dados.codigo));

    if (existente) {
        throw new ErroApi(422, "Já existe um cupom com esse código.");
    }

    const [cupom] = await transacao
        .insert(cupons)
        .values({
            codigo: dados.codigo,
            tipo_desconto: dados.tipo_desconto,
            valor_desconto: dados.valor_desconto,
            quantidade_faturas: dados.quantidade_faturas,
            ...(await montarCamposEditaveis(transacao, dados)),
        })
        .returning({ id: cupons.id });

    return buscar(transacao, cupom!.id);
};

const travar = async (transacao: Transacao, cupomId: string) => {
    await transacao.select({ id: cupons.id }).from(cupons).where(eq(cupons.id, cupomId)).for("update");

    return buscar(transacao, cupomId);
};

/** Muda só prazo, limite, planos, ciclo e descrição. */
export const editar = async (transacao: Transacao, cupomId: string, dados: DadosEdicaoCupom) => {
    const antes = await travar(transacao, cupomId);

    await transacao
        .update(cupons)
        .set(await montarCamposEditaveis(transacao, dados))
        .where(eq(cupons.id, cupomId));

    return { antes, depois: await buscar(transacao, cupomId) };
};

/** Desativar não tira o desconto de quem já usou: só impede novos usos. */
export const definirAtivo = async (transacao: Transacao, cupomId: string, ativo: boolean) => {
    const antes = await travar(transacao, cupomId);

    if (antes.ativo === ativo) {
        throw new ErroApi(422, ativo ? "Este cupom já está ativo." : "Este cupom já está desativado.");
    }

    await transacao.update(cupons).set({ ativo }).where(eq(cupons.id, cupomId));

    return { antes, depois: await buscar(transacao, cupomId) };
};

/** Só o cupom que ninguém usou; o usado pode ser desativado. */
export const excluir = async (transacao: Transacao, cupomId: string) => {
    const cupom = await travar(transacao, cupomId);

    if (cupom.usos > 0) {
        throw new ErroApi(422, "Este cupom já foi usado e não pode ser excluído. Desative-o.");
    }

    await transacao.delete(cupons).where(eq(cupons.id, cupomId));

    return cupom;
};
