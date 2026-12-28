import type {
    DadosItemCatalogo,
    FiltrosCatalogo,
    ItemCatalogo,
    OrigemItemCatalogo,
    PaginaResultado,
} from "@fechadin/shared";
import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";

import { db, type Db, type Transacao } from "../../db/conexao";
import { catalogoApelidos, catalogoItens, empresas } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import { contemTexto, paginar } from "../../utils/paginacao";
import * as NomeItemUtil from "./nome-item.util";

const COLUNAS = {
    id: catalogoItens.id,
    nome: catalogoItens.nome,
    descricao: catalogoItens.descricao,
    unidade: catalogoItens.unidade,
    preco_centavos: catalogoItens.preco_centavos,
    origem: catalogoItens.origem,
    atualizado_em: catalogoItens.atualizado_em,
};

type ItemSalvo = Omit<ItemCatalogo, "atualizado_em"> & { atualizado_em: Date };

const montar = (item: ItemSalvo): ItemCatalogo => ({ ...item, atualizado_em: item.atualizado_em.toISOString() });

/** Página dos itens da empresa em ordem alfabética. */
export const listar = async (
    empresaId: string,
    { busca, direcao, page, rows }: FiltrosCatalogo,
): Promise<PaginaResultado<ItemCatalogo>> => {
    const ordenar = direcao === "asc" ? asc : desc;
    const consulta = db
        .select(COLUNAS)
        .from(catalogoItens)
        .where(
            and(
                eq(catalogoItens.empresa_id, empresaId),
                or(contemTexto(catalogoItens.nome, busca), contemTexto(catalogoItens.descricao, busca)),
            ),
        )
        .orderBy(ordenar(sql`lower(unaccent(${catalogoItens.nome}))`), ordenar(catalogoItens.id))
        .$dynamic();
    const pagina = await paginar(consulta, { page, rows });

    return { ...pagina, data: pagina.data.map(montar) };
};

/** Lança 404 quando o item não existe ou é de outra empresa. */
export const buscar = async (empresaId: string, itemId: string): Promise<ItemCatalogo> => {
    const [item] = await db
        .select(COLUNAS)
        .from(catalogoItens)
        .where(and(eq(catalogoItens.id, itemId), eq(catalogoItens.empresa_id, empresaId)));

    if (!item) {
        throw new ErroApi(404, "Item não encontrado no catálogo.");
    }

    return montar(item);
};

/** Faz as gravações no catálogo da empresa esperarem umas pelas outras até o fim da transação. */
export const travar = async (transacao: Transacao, empresaId: string) => {
    await transacao.select({ id: empresas.id }).from(empresas).where(eq(empresas.id, empresaId)).for("update");
};

export type ItemEncontrado = Pick<ItemCatalogo, "id" | "nome" | "unidade" | "preco_centavos"> & {
    /** Nome ou apelido que casou, normalizado. */
    termo: string;
};

/** Itens cujo nome ou apelido é um dos `nomes`, sem diferenciar acento, maiúscula nem pontuação. */
export const listarPorNome = async (
    transacao: Db | Transacao,
    empresaId: string,
    nomes: string[],
): Promise<ItemEncontrado[]> => {
    const termos = [...new Set(nomes.map(NomeItemUtil.normalizarNome))].filter(Boolean);

    if (termos.length === 0) {
        return [];
    }

    const { id, nome, unidade, preco_centavos } = COLUNAS;
    const [porNome, porApelido] = await Promise.all([
        transacao
            .select({ id, nome, unidade, preco_centavos, termo: catalogoItens.nome_normalizado })
            .from(catalogoItens)
            .where(and(eq(catalogoItens.empresa_id, empresaId), inArray(catalogoItens.nome_normalizado, termos))),
        transacao
            .select({ id, nome, unidade, preco_centavos, termo: catalogoApelidos.termo })
            .from(catalogoApelidos)
            .innerJoin(catalogoItens, eq(catalogoItens.id, catalogoApelidos.catalogo_item_id))
            .where(and(eq(catalogoApelidos.empresa_id, empresaId), inArray(catalogoApelidos.termo, termos))),
    ]);

    return [...porNome, ...porApelido];
};

/** Item com o nome ou o apelido e uma unidade que serve para a mesma conta. */
export const buscarIgual = async (
    transacao: Db | Transacao,
    empresaId: string,
    { nome, unidade }: Pick<DadosItemCatalogo, "nome" | "unidade">,
): Promise<ItemEncontrado | undefined> => {
    const itens = await listarPorNome(transacao, empresaId, [nome]);

    return itens.find((item) => NomeItemUtil.ehMesmaUnidade(item.unidade, unidade));
};

export const buscarPorId = async (transacao: Db | Transacao, empresaId: string, itemId: string) => {
    const [item] = await transacao
        .select(COLUNAS)
        .from(catalogoItens)
        .where(and(eq(catalogoItens.id, itemId), eq(catalogoItens.empresa_id, empresaId)));

    return item;
};

/** Lança 422 quando a empresa já tem um item com o mesmo nome e a mesma unidade. */
const conferirRepetido = async (
    transacao: Transacao,
    empresaId: string,
    { nome, unidade }: DadosItemCatalogo,
    itemId?: string,
) => {
    const iguais = await transacao
        .select({ id: catalogoItens.id, nome: catalogoItens.nome, unidade: catalogoItens.unidade })
        .from(catalogoItens)
        .where(
            and(
                eq(catalogoItens.empresa_id, empresaId),
                eq(catalogoItens.nome_normalizado, NomeItemUtil.normalizarNome(nome)),
            ),
        );
    const repetido = iguais.find(({ id, unidade: outra }) => {
        return id !== itemId && NomeItemUtil.ehMesmaUnidade(outra, unidade);
    });

    if (repetido) {
        throw new ErroApi(422, `${repetido.nome} já está no catálogo. Edite o item que existe ou mude o nome.`);
    }
};

const montarColunas = (dados: DadosItemCatalogo) => ({
    ...dados,
    nome_normalizado: NomeItemUtil.normalizarNome(dados.nome),
    unidade_normalizada: NomeItemUtil.normalizarUnidade(dados.unidade),
});

/** Devolve o id do item novo. Depois do commit, chame `CatalogoJobs.avisarMudanca`. */
export const criar = async (
    transacao: Transacao,
    empresaId: string,
    dados: DadosItemCatalogo,
    origem: OrigemItemCatalogo,
): Promise<string> => {
    await travar(transacao, empresaId);
    await conferirRepetido(transacao, empresaId, dados);

    const [item] = await transacao
        .insert(catalogoItens)
        .values({ empresa_id: empresaId, origem, ...montarColunas(dados) })
        .returning({ id: catalogoItens.id });

    return item!.id;
};

/**
 * Descarta o embedding quando o nome ou a descrição muda. Lança 404 quando o item não é da empresa. Depois do
 * commit, chame `CatalogoJobs.avisarMudanca`.
 */
export const editar = async (transacao: Transacao, empresaId: string, itemId: string, dados: DadosItemCatalogo) => {
    await travar(transacao, empresaId);

    const anterior = await buscarPorId(transacao, empresaId, itemId);

    if (!anterior) {
        throw new ErroApi(404, "Item não encontrado no catálogo.");
    }

    await conferirRepetido(transacao, empresaId, dados, itemId);

    const mudouTexto = anterior.nome !== dados.nome || anterior.descricao !== dados.descricao;

    await transacao
        .update(catalogoItens)
        .set({ ...montarColunas(dados), ...(mudouTexto && { embedding: null, embedding_modelo: null }) })
        .where(eq(catalogoItens.id, itemId));
};

/** Sem conferir repetidos: quem chama já travou a empresa e procurou os iguais. */
export const criarVarios = async (
    transacao: Transacao,
    empresaId: string,
    itens: DadosItemCatalogo[],
    origem: OrigemItemCatalogo,
) => {
    if (itens.length > 0) {
        await transacao
            .insert(catalogoItens)
            .values(itens.map((dados) => ({ empresa_id: empresaId, origem, ...montarColunas(dados) })));
    }
};

export const mudarPreco = async (transacao: Transacao, empresaId: string, itemId: string, precoCentavos: number) => {
    await transacao
        .update(catalogoItens)
        .set({ preco_centavos: precoCentavos })
        .where(and(eq(catalogoItens.id, itemId), eq(catalogoItens.empresa_id, empresaId)));
};

/** Os apelidos saem junto; os orçamentos já feitos não mudam. */
export const excluir = async (empresaId: string, itemId: string) => {
    const excluidos = await db
        .delete(catalogoItens)
        .where(and(eq(catalogoItens.id, itemId), eq(catalogoItens.empresa_id, empresaId)))
        .returning({ id: catalogoItens.id });

    if (excluidos.length === 0) {
        throw new ErroApi(404, "Item não encontrado no catálogo.");
    }
};

/** Liga o termo ao item; o termo que já apontava para outro passa para este. */
export const gravarApelido = async (transacao: Transacao, empresaId: string, itemId: string, termo: string) => {
    await transacao
        .insert(catalogoApelidos)
        .values({ empresa_id: empresaId, catalogo_item_id: itemId, termo: NomeItemUtil.normalizarNome(termo) })
        .onConflictDoUpdate({
            target: [catalogoApelidos.empresa_id, catalogoApelidos.termo],
            set: { catalogo_item_id: itemId, atualizado_em: new Date() },
        });
};
