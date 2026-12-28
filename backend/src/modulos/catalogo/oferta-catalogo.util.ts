import {
    ChaveFuncionalidade,
    esquemaItemCatalogo,
    type ItemOfertaCatalogo,
    type ItemRascunho,
    OrigemItemCatalogo,
} from "@fechadin/shared";

import type { Transacao } from "../../db/conexao";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";
import * as CatalogoItemUtil from "./catalogo-item.util";
import * as NomeItemUtil from "./nome-item.util";

export const MAXIMO_OFERTA = 20;

type Encontrado = Pick<CatalogoItemUtil.ItemEncontrado, "id" | "nome" | "unidade" | "preco_centavos">;

const LIMITE_NOME = 200;

/** Descrição do orçamento como nome de item do catálogo: uma linha só, no tamanho aceito. */
const prepararNome = (descricao: string) => descricao.replace(/\s+/g, " ").trim().slice(0, LIMITE_NOME).trim();

const montarAtualizacao = (encontrado: Encontrado, precoCentavos: number): ItemOfertaCatalogo => ({
    acao: "atualizar",
    catalogo_item_id: encontrado.id,
    nome: encontrado.nome,
    unidade: encontrado.unidade,
    preco_centavos: precoCentavos,
    preco_atual_centavos: encontrado.preco_centavos,
});

const buscarNoCatalogo = async (
    transacao: Transacao,
    empresaId: string,
    nome: string,
    { unidade, origem_preco }: ItemRascunho,
): Promise<Encontrado | undefined> => {
    const deOrigem =
        origem_preco?.tipo === "catalogo"
            ? await CatalogoItemUtil.buscarPorId(transacao, empresaId, origem_preco.catalogo_item_id)
            : undefined;

    return deOrigem ?? CatalogoItemUtil.buscarIgual(transacao, empresaId, { nome, unidade });
};

/**
 * O que vale a pena guardar dos itens de um orçamento: os que não estão no catálogo e os que estão com outro preço.
 * Vazio quando o plano não tem o catálogo.
 */
export const montar = async (
    transacao: Transacao,
    empresaId: string,
    itens: ItemRascunho[],
): Promise<ItemOfertaCatalogo[]> => {
    if (!(await FuncionalidadeUtil.pode(transacao, empresaId, ChaveFuncionalidade.CATALOGO_IA))) {
        return [];
    }

    const ofertas = new Map<string, ItemOfertaCatalogo>();

    for (const item of itens) {
        const { unidade, valor_unitario_centavos: preco } = item;
        const nome = prepararNome(item.descricao);
        const encontrado = await buscarNoCatalogo(transacao, empresaId, nome, item);
        const chave = encontrado?.id ?? NomeItemUtil.montarChave(nome, unidade);

        if (preco && nome && preco !== encontrado?.preco_centavos && !ofertas.has(chave)) {
            ofertas.set(
                chave,
                encontrado
                    ? montarAtualizacao(encontrado, preco)
                    : { acao: "criar", nome, unidade, preco_centavos: preco },
            );
        }
    }

    return [...ofertas.values()];
};

/** Guarda como apelido o jeito que a pessoa chamou o item, quando o preço dele veio do catálogo e foi mantido. */
export const aprenderApelidos = async (transacao: Transacao, empresaId: string, itens: ItemRascunho[]) => {
    for (const { descricao, origem_preco, valor_unitario_centavos } of itens) {
        if (
            origem_preco?.tipo !== "catalogo" ||
            origem_preco.preco_centavos !== valor_unitario_centavos ||
            origem_preco.termo !== descricao ||
            NomeItemUtil.normalizarNome(descricao) === ""
        ) {
            continue;
        }

        const item = await CatalogoItemUtil.buscarPorId(transacao, empresaId, origem_preco.catalogo_item_id);

        if (item && NomeItemUtil.normalizarNome(item.nome) !== NomeItemUtil.normalizarNome(descricao)) {
            await CatalogoItemUtil.gravarApelido(transacao, empresaId, item.id, descricao);
        }
    }
};

/** `conflitos` são os que mudaram no catálogo depois da pergunta, com o preço de agora: nada deles foi gravado. */
export type ResultadoGravacao = { guardados: ItemOfertaCatalogo[]; conflitos: ItemOfertaCatalogo[]; mudou: boolean };

const gravarItem = async (
    transacao: Transacao,
    empresaId: string,
    item: ItemOfertaCatalogo,
): Promise<Omit<ResultadoGravacao, "mudou"> & { mudou?: boolean }> => {
    const { nome, unidade, preco_centavos } = item;
    const porId =
        item.acao === "atualizar"
            ? await CatalogoItemUtil.buscarPorId(transacao, empresaId, item.catalogo_item_id)
            : undefined;
    const atual = porId ?? (await CatalogoItemUtil.buscarIgual(transacao, empresaId, { nome, unidade }));

    if (atual?.preco_centavos === preco_centavos) {
        return { guardados: [item], conflitos: [] };
    }

    if (atual) {
        if (!porId || item.acao !== "atualizar" || porId.preco_centavos !== item.preco_atual_centavos) {
            return { guardados: [], conflitos: [montarAtualizacao(atual, preco_centavos)] };
        }

        const { descricao } = porId;

        await CatalogoItemUtil.editar(transacao, empresaId, porId.id, {
            nome: porId.nome,
            unidade: porId.unidade,
            descricao,
            preco_centavos,
        });

        return { guardados: [item], conflitos: [], mudou: true };
    }

    if (item.acao === "atualizar") {
        return { guardados: [], conflitos: [{ acao: "criar", nome, unidade, preco_centavos }] };
    }

    const dados = esquemaItemCatalogo.parse({ nome, unidade, preco_centavos, descricao: "" });

    await CatalogoItemUtil.criar(transacao, empresaId, dados, OrigemItemCatalogo.CONVERSA);

    return { guardados: [item], conflitos: [], mudou: true };
};

/** Grava os itens aceitos. Com `mudou`, chame `CatalogoJobs.avisarMudanca` depois do commit. */
export const gravar = async (
    transacao: Transacao,
    empresaId: string,
    itens: ItemOfertaCatalogo[],
): Promise<ResultadoGravacao> => {
    const resultado: ResultadoGravacao = { guardados: [], conflitos: [], mudou: false };

    await CatalogoItemUtil.travar(transacao, empresaId);

    for (const item of itens) {
        const { guardados, conflitos, mudou = false } = await gravarItem(transacao, empresaId, item);

        resultado.guardados.push(...guardados);
        resultado.conflitos.push(...conflitos);
        resultado.mudou ||= mudou;
    }

    return resultado;
};
