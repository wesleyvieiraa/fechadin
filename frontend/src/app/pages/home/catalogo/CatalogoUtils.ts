import type { DadosItemCatalogo, ItemCatalogo } from "@fechadin/shared";
import type { DefaultValues } from "react-hook-form";

export const ITENS_POR_PAGINA = 20;

/** O preço do item novo começa sem valor, para o campo abrir vazio. */
export const montarValores = (
    item?: Partial<Omit<DadosItemCatalogo, "preco_centavos">> & { preco_centavos?: number | null },
): DefaultValues<DadosItemCatalogo> => ({
    nome: item?.nome ?? "",
    descricao: item?.descricao ?? "",
    unidade: item?.unidade ?? "",
    preco_centavos: item?.preco_centavos ?? undefined,
});

export const descreverTotal = (total: number): string => {
    return `${total.toLocaleString("pt-BR")} ${total === 1 ? "item" : "itens"}`;
};

/** "por m², 2 demãos"; vazio quando o item só tem nome e preço. */
export const descreverDetalhe = ({ unidade, descricao }: Pick<ItemCatalogo, "unidade" | "descricao">): string => {
    return [unidade && `por ${unidade}`, descricao].filter(Boolean).join(", ");
};
