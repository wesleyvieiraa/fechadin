import {
    type DadosImportacaoCatalogo,
    type DadosItemCatalogo,
    type ItemLido,
    type LeituraTabela,
    type ResultadoImportacao,
    TAMANHO_MAXIMO_TABELA_BYTES,
} from "@fechadin/shared";

import * as CatalogoUtils from "./CatalogoUtils";

export const ITENS_POR_PAGINA = 50;
/** Arquivo de `public/`; o backend ignora a aba de exemplo dele pelo nome. */
export const URL_MODELO = "/modelo-tabela-de-precos.xlsx";

export const TIPOS_TABELA = "image/png,image/jpeg,image/webp,.xlsx,.csv";

export type ItemConferencia = Pick<ItemLido, "nome" | "descricao" | "unidade" | "existente" | "repetido"> & {
    id: number;
    preco_centavos: number | null;
    marcado: boolean;
};

export type SituacaoItem = "novo" | "atualizar" | "igual" | "sem_preco";

/** Motivo para não enviar o arquivo; `null` quando ele pode seguir para a API. */
export const validarArquivo = ({ size }: Pick<File, "size">): string | null => {
    return size > TAMANHO_MAXIMO_TABELA_BYTES ? "Esse arquivo passa de 10 MB. Envie um menor." : null;
};

export const obterSituacao = ({
    preco_centavos,
    existente,
}: Pick<ItemConferencia, "preco_centavos" | "existente">): SituacaoItem => {
    if (preco_centavos === null) {
        return "sem_preco";
    }

    if (!existente) {
        return "novo";
    }

    return existente.preco_centavos === preco_centavos ? "igual" : "atualizar";
};

/** Itens com o preço da coluna escolhida; vêm marcados os novos e os que mudam de preço. */
export const montarItens = ({ itens }: LeituraTabela, coluna: number): ItemConferencia[] => {
    return itens.map(({ precos_centavos, ...item }, id) => {
        const preco = { preco_centavos: precos_centavos[coluna] ?? null };
        const situacao = obterSituacao({ ...item, ...preco });

        return { ...item, ...preco, id, marcado: !item.repetido && ["novo", "atualizar"].includes(situacao) };
    });
};

/** Mudar o nome ou a unidade desfaz a ligação com o item do catálogo: quem procura de novo é a API. */
export const editarItem = (item: ItemConferencia, dados: DadosItemCatalogo): ItemConferencia => {
    const mesmoItem = item.nome === dados.nome && item.unidade === dados.unidade;

    return { ...item, ...dados, existente: mesmoItem ? item.existente : null, marcado: true };
};

export const listarEscolhidos = (itens: ItemConferencia[]): ItemConferencia[] => {
    return itens.filter((item) => item.marcado && item.preco_centavos !== null);
};

export const montarDados = (escolhidos: ItemConferencia[]): DadosImportacaoCatalogo => ({
    itens: escolhidos.map(({ nome, descricao, unidade, preco_centavos, existente }) => ({
        nome,
        descricao,
        unidade,
        preco_centavos: preco_centavos!,
        preco_atual_centavos: existente?.preco_centavos ?? null,
    })),
});

/**
 * Tira o que foi guardado e mostra, desmarcado, o que ficou de fora porque o catálogo tem outro preço. As outras
 * linhas do mesmo item também passam a mostrar o preço de agora.
 */
export const aplicarResultado = (
    itens: ItemConferencia[],
    escolhidos: ItemConferencia[],
    { conflitos }: ResultadoImportacao,
): ItemConferencia[] => {
    const existentes = new Map(conflitos.map(({ posicao, existente }) => [escolhidos[posicao]!.id, existente]));
    const porNome = new Map(conflitos.map(({ existente }) => [existente.nome, existente]));
    const guardados = new Set(escolhidos.map(({ id }) => id).filter((id) => !existentes.has(id)));

    return itens
        .filter(({ id }) => !guardados.has(id))
        .map((item) => {
            const conflito = existentes.get(item.id);
            const existente = conflito ?? porNome.get(item.existente?.nome ?? "") ?? item.existente;

            return { ...item, existente, marcado: item.marcado && !conflito };
        });
};

/** "12 itens novos e 3 com preço atualizado". */
export const descreverResultado = ({
    criados,
    atualizados,
}: Pick<ResultadoImportacao, "criados" | "atualizados">): string => {
    const novos = criados > 0 ? `${CatalogoUtils.descreverTotal(criados)} ${criados === 1 ? "novo" : "novos"}` : "";
    const mudados =
        atualizados > 0
            ? `${criados > 0 ? atualizados.toLocaleString("pt-BR") : CatalogoUtils.descreverTotal(atualizados)} com preço atualizado`
            : "";

    return [novos, mudados].filter(Boolean).join(" e ") || "Nada mudou no catálogo";
};

/** Primeiro item com preço na coluna, para a pessoa reconhecer qual é. */
export const buscarExemplo = ({ itens }: LeituraTabela, coluna: number) => {
    const item = itens.find(({ precos_centavos }) => typeof precos_centavos[coluna] === "number");

    return item ? { nome: item.nome, preco_centavos: item.precos_centavos[coluna]! } : null;
};
