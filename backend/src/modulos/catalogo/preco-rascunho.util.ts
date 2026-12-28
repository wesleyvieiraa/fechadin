import {
    ChaveFuncionalidade,
    formatarCentavos,
    type ItemRascunho,
    type OrigemPreco,
    type RascunhoConversa,
    TarefaIa,
} from "@fechadin/shared";

import { logger } from "../../config/logger";
import { db } from "../../db/conexao";
import * as IaUtil from "../../integracoes/ia/ia.util";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";
import * as BuscaPrecoUtil from "./busca-preco.util";
import * as CatalogoItemUtil from "./catalogo-item.util";
import * as NomeItemUtil from "./nome-item.util";

/** Itens diferentes procurados por vez; os outros têm o preço perguntado. */
const MAXIMO_ITENS = 40;

type Achado = Pick<ItemRascunho, "unidade"> & { preco_centavos: number; origem: OrigemPreco };

/** `falta_medida`: o preço achado é por medida e o item não diz quanto. */
type Resultado = { situacao: "serve" | "falta_medida"; achado: Achado };

export type RascunhosComPreco = { rascunhos: RascunhoConversa[]; avisos: string[] };

/** Texto que vai para a IA, sem nada que feche a marca em que ele está. */
const proteger = (texto: string) => texto.replace(/[<>]/g, " ");

const converterCandidato = (candidato: BuscaPrecoUtil.CandidatoPreco, termo: string): Achado => {
    const { nome, unidade, preco_centavos } = candidato;

    return {
        unidade,
        preco_centavos,
        origem:
            candidato.origem === "catalogo"
                ? { tipo: "catalogo", catalogo_item_id: candidato.catalogo_item_id, nome, termo, preco_centavos }
                : { tipo: "orcamento", numero: candidato.numero, preco_centavos },
    };
};

const montarResultado = (achado: Achado, unidade: string): Resultado | null => {
    const situacao = NomeItemUtil.compararUnidades(unidade, achado.unidade);

    return situacao === "diferente" ? null : { situacao, achado };
};

/** O nome ou o apelido é o mesmo: não precisa de IA. `null` quando não há um só que sirva. */
const buscarExato = (
    { descricao, unidade }: BuscaPrecoUtil.ItemBuscado,
    iguais: CatalogoItemUtil.ItemEncontrado[],
): Resultado | null => {
    const resultados = iguais
        .filter(({ termo }) => termo === NomeItemUtil.normalizarNome(descricao))
        .map(({ id, nome, unidade: doCatalogo, preco_centavos }) => {
            const origem = {
                tipo: "catalogo" as const,
                catalogo_item_id: id,
                nome,
                termo: descricao,
                preco_centavos,
            };

            return montarResultado({ unidade: doCatalogo, preco_centavos, origem }, unidade);
        })
        .filter((resultado) => resultado !== null);
    const servem = resultados.filter(({ situacao }) => situacao === "serve");

    if (servem.length > 0) {
        return servem[0]!;
    }

    return resultados.length === 1 ? resultados[0]! : null;
};

/** Itens e candidatos como a IA lê; o que não tem candidato fica de fora, sem mudar o número dos outros. */
export const descreverItens = (
    itens: BuscaPrecoUtil.ItemBuscado[],
    candidatos: BuscaPrecoUtil.CandidatoPreco[][],
): string => {
    const descritos = itens.map((item, i) => ({
        item: i + 1,
        descricao: item.descricao,
        unidade: item.unidade,
        candidatos: candidatos[i]!.map(({ nome, descricao, unidade, preco_centavos, origem, data }, posicao) => ({
            candidato: posicao + 1,
            nome,
            ...(descricao && { descricao }),
            unidade,
            preco_reais: preco_centavos / 100,
            origem,
            data: data.toISOString().slice(0, 10),
        })),
    }));
    const comCandidatos = descritos.filter((descrito) => descrito.candidatos.length > 0);

    return `<itens>\n${proteger(JSON.stringify(comCandidatos, null, 1))}\n</itens>`;
};

const escolherComIa = async (
    empresaId: string,
    itens: BuscaPrecoUtil.ItemBuscado[],
    candidatos: BuscaPrecoUtil.CandidatoPreco[][],
): Promise<(BuscaPrecoUtil.CandidatoPreco | null)[]> => {
    if (candidatos.every((doItem) => doItem.length === 0)) {
        return itens.map(() => null);
    }

    const { correspondencias } = await IaUtil.executar(
        TarefaIa.CORRESPONDENCIA_CATALOGO,
        { texto: descreverItens(itens, candidatos), imagens: [] },
        { empresa_id: empresaId },
    );

    return itens.map((_, i) => {
        const escolha = correspondencias.find(({ item }) => item === i + 1);

        return candidatos[i]![(escolha?.candidato ?? 0) - 1] ?? null;
    });
};

const buscarPrecos = async (empresaId: string, itens: BuscaPrecoUtil.ItemBuscado[]): Promise<(Resultado | null)[]> => {
    const iguais = await CatalogoItemUtil.listarPorNome(
        db,
        empresaId,
        itens.map(({ descricao }) => descricao),
    );
    const exatos = itens.map((item) => buscarExato(item, iguais));
    const outros = itens.filter((_, i) => exatos[i] === null);
    const candidatos = await BuscaPrecoUtil.buscar(empresaId, outros);
    const escolhidos = await escolherComIa(empresaId, outros, candidatos);

    return itens.map((item, i) => {
        const escolhido = exatos[i] ? null : escolhidos[outros.indexOf(item)];

        return (
            exatos[i] ??
            (escolhido ? montarResultado(converterCandidato(escolhido, item.descricao), item.unidade) : null)
        );
    });
};

const montarAvisoMedida = (descricao: string, { unidade, preco_centavos, origem }: Achado): string => {
    const onde = origem.tipo === "catalogo" ? "no seu catálogo" : "no último orçamento";

    return `${descricao.replace(/[*_~`]/g, "")}: ${onde} custa ${formatarCentavos(preco_centavos)} por ${unidade}. Me diga a medida que eu calculo.`;
};

const preencher = async (empresaId: string, rascunhos: RascunhoConversa[]): Promise<RascunhosComPreco> => {
    const semPreco = new Map<string, BuscaPrecoUtil.ItemBuscado>();

    for (const item of rascunhos.flatMap(({ rascunho }) => rascunho.itens)) {
        if (item.valor_unitario_centavos === null) {
            semPreco.set(NomeItemUtil.montarChave(item.descricao, item.unidade), {
                descricao: item.descricao,
                unidade: item.unidade,
            });
        }
    }

    const chaves = [...semPreco.keys()].slice(0, MAXIMO_ITENS);

    if (chaves.length === 0) {
        return { rascunhos, avisos: [] };
    }

    const resultados = await buscarPrecos(
        empresaId,
        chaves.map((chave) => semPreco.get(chave)!),
    );
    const porChave = new Map(chaves.map((chave, i) => [chave, resultados[i]]));
    const avisos = chaves.flatMap((chave, i) => {
        const resultado = resultados[i];

        return resultado?.situacao === "falta_medida"
            ? [montarAvisoMedida(semPreco.get(chave)!.descricao, resultado.achado)]
            : [];
    });
    const preencherItem = (item: ItemRascunho): ItemRascunho => {
        const resultado =
            item.valor_unitario_centavos === null
                ? porChave.get(NomeItemUtil.montarChave(item.descricao, item.unidade))
                : null;

        if (resultado?.situacao !== "serve") {
            return item;
        }

        const { preco_centavos, origem } = resultado.achado;
        const origemDoItem = origem.tipo === "catalogo" ? { ...origem, termo: item.descricao } : origem;

        return { ...item, valor_unitario_centavos: preco_centavos, origem_preco: origemDoItem };
    };

    return {
        rascunhos: rascunhos.map((aberto) => ({
            ...aberto,
            rascunho: { ...aberto.rascunho, itens: aberto.rascunho.itens.map(preencherItem) },
        })),
        avisos,
    };
};

/**
 * Preenche o preço dos itens que estão sem, com o do catálogo ou dos orçamentos enviados. Fora do plano, ou quando
 * a busca falha, devolve os rascunhos como vieram.
 */
export const preencherPrecos = async (empresaId: string, rascunhos: RascunhoConversa[]): Promise<RascunhosComPreco> => {
    try {
        return (await FuncionalidadeUtil.pode(db, empresaId, ChaveFuncionalidade.CATALOGO_IA))
            ? await preencher(empresaId, rascunhos)
            : { rascunhos, avisos: [] };
    } catch (erro) {
        logger.error({ empresa_id: empresaId, erro: (erro as Error).message }, "busca de preços falhou");

        return { rascunhos, avisos: [] };
    }
};
