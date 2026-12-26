import type { DadosPlano, FiltrosPlanos, PlanoPublico } from "@fechadin/shared";
import { and, asc, desc, eq, isNotNull, isNull, ne, sql } from "drizzle-orm";

import { type Db, db, type Transacao } from "../../db/conexao";
import { planos, planoVersoes } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import { contemTexto, paginar } from "../../utils/paginacao";
import * as PlanoVersaoUtil from "./plano-versao.util";

const COLUNAS_ORDENACAO = { nome: sql`lower(${planos.nome})`, preco: planoVersoes.preco_centavos };

/** Planos com a versão atual de cada um. */
export const listar = async (filtros: FiltrosPlanos) => {
    const ordenar = filtros.direcao === "asc" ? asc : desc;
    const consulta = db
        .select({
            id: planos.id,
            nome: planos.nome,
            arquivado_em: planos.arquivado_em,
            mais_vendido: planos.mais_vendido,
            versao_atual: {
                id: planoVersoes.id,
                numero: planoVersoes.numero,
                preco_centavos: planoVersoes.preco_centavos,
                criado_em: planoVersoes.criado_em,
            },
        })
        .from(planos)
        .innerJoin(
            planoVersoes,
            and(
                eq(planoVersoes.plano_id, planos.id),
                sql`${planoVersoes.numero} = (
                    select max(todas.numero) from plano_versoes todas where todas.plano_id = ${planos.id}
                )`,
            ),
        )
        .where(
            and(
                filtros.arquivados ? isNotNull(planos.arquivado_em) : isNull(planos.arquivado_em),
                contemTexto(planos.nome, filtros.busca),
            ),
        )
        .orderBy(ordenar(COLUNAS_ORDENACAO[filtros.ordenar_por]), asc(planos.id))
        .$dynamic();

    const pagina = await paginar(consulta, filtros);
    const condicoes = await PlanoVersaoUtil.buscarCondicoes(
        db,
        pagina.data.map((plano) => plano.versao_atual.id),
    );

    return {
        ...pagina,
        data: pagina.data.map((plano) => ({
            ...plano,
            versao_atual: { ...plano.versao_atual, ...condicoes.get(plano.versao_atual.id)! },
        })),
    };
};

/** Planos ativos com as condições da versão atual, do mais barato ao mais caro. */
export const listarPublicos = async (): Promise<PlanoPublico[]> => {
    const { data } = await listar({
        busca: "",
        page: 1,
        rows: 100,
        ordenar_por: "preco",
        direcao: "asc",
        arquivados: false,
    });

    return data.map(({ id, nome, mais_vendido, versao_atual }) => ({
        id,
        nome,
        mais_vendido,
        preco_centavos: versao_atual.preco_centavos,
        orcamentos_por_dia: versao_atual.orcamentos_por_dia,
        orcamentos_por_mes: versao_atual.orcamentos_por_mes,
        funcionalidades: versao_atual.funcionalidades,
    }));
};

/** Plano com todas as versões; lança `ErroApi` 404 quando não existe. */
export const buscar = async (transacao: Db | Transacao, planoId: string) => {
    const [plano] = await transacao
        .select({
            id: planos.id,
            nome: planos.nome,
            arquivado_em: planos.arquivado_em,
            mais_vendido: planos.mais_vendido,
        })
        .from(planos)
        .where(eq(planos.id, planoId));

    if (!plano) {
        throw new ErroApi(404, "Plano não encontrado.");
    }

    const versoes = await PlanoVersaoUtil.listar(transacao, planoId);

    return { ...plano, versao_atual: versoes[0]!, versoes };
};

type PlanoCompleto = Awaited<ReturnType<typeof buscar>>;

/** Trava a linha do plano até o fim da transação, para duas edições não criarem a mesma versão. */
const travar = async (transacao: Transacao, planoId: string) => {
    await transacao.select({ id: planos.id }).from(planos).where(eq(planos.id, planoId)).for("update");
};

const garantirNomeLivre = async (transacao: Transacao, nome: string, planoId?: string) => {
    const [existente] = await transacao
        .select({ id: planos.id })
        .from(planos)
        .where(and(sql`lower(${planos.nome}) = lower(${nome})`, planoId ? ne(planos.id, planoId) : undefined));

    if (existente) {
        throw new ErroApi(422, "Já existe um plano com esse nome, ativo ou arquivado.");
    }
};

/** Tira a marcação do plano que a tem hoje, para o índice único aceitar a do próximo. */
const desmarcarMaisVendido = async (transacao: Transacao) => {
    await transacao.update(planos).set({ mais_vendido: false }).where(eq(planos.mais_vendido, true));
};

/** Dados do plano gravados na auditoria. */
export const resumir = ({ nome, arquivado_em, mais_vendido, versao_atual }: PlanoCompleto) => ({
    nome,
    arquivado: arquivado_em !== null,
    mais_vendido,
    versao: versao_atual.numero,
    preco_centavos: versao_atual.preco_centavos,
    orcamentos_por_dia: versao_atual.orcamentos_por_dia,
    orcamentos_por_mes: versao_atual.orcamentos_por_mes,
    funcionalidades: versao_atual.funcionalidades,
});

/** Cria o plano na versão 1; com `mais_vendido`, desmarca o plano que tinha a marcação. */
export const criar = async (transacao: Transacao, dados: DadosPlano) => {
    await garantirNomeLivre(transacao, dados.nome);

    if (dados.mais_vendido) {
        await desmarcarMaisVendido(transacao);
    }

    const [plano] = await transacao
        .insert(planos)
        .values({ nome: dados.nome, mais_vendido: dados.mais_vendido })
        .returning({ id: planos.id });

    await PlanoVersaoUtil.criar(transacao, plano!.id, 1, dados);

    return buscar(transacao, plano!.id);
};

/**
 * Atualiza o nome e a marcação de mais vendido (que sai do plano que a tinha) e, se preço, cota ou módulos
 * mudaram, cria a versão seguinte.
 */
export const editar = async (transacao: Transacao, planoId: string, dados: DadosPlano) => {
    await travar(transacao, planoId);

    const antes = await buscar(transacao, planoId);

    await garantirNomeLivre(transacao, dados.nome, planoId);

    if (dados.mais_vendido && !antes.mais_vendido) {
        await desmarcarMaisVendido(transacao);
    }

    await transacao
        .update(planos)
        .set({ nome: dados.nome, mais_vendido: dados.mais_vendido })
        .where(eq(planos.id, planoId));

    if (!PlanoVersaoUtil.saoIguais(antes.versao_atual, dados)) {
        await PlanoVersaoUtil.criar(transacao, planoId, antes.versao_atual.numero + 1, dados);
    }

    return { antes, depois: await buscar(transacao, planoId) };
};

/** Arquiva ou desarquiva; lança `ErroApi` 422 quando o plano já está na situação pedida. */
export const definirArquivado = async (transacao: Transacao, planoId: string, arquivado: boolean) => {
    await travar(transacao, planoId);

    const antes = await buscar(transacao, planoId);

    if ((antes.arquivado_em !== null) === arquivado) {
        throw new ErroApi(422, arquivado ? "O plano já está arquivado." : "O plano não está arquivado.");
    }

    await transacao
        .update(planos)
        .set({ arquivado_em: arquivado ? new Date() : null })
        .where(eq(planos.id, planoId));

    return { antes, depois: await buscar(transacao, planoId) };
};
