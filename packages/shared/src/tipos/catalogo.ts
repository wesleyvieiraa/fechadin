import type { OrigemItemCatalogo } from "../enums/origem-item-catalogo";
import type { DadosItemCatalogo } from "../esquemas/catalogo";

export type ItemCatalogo = DadosItemCatalogo & {
    id: string;
    origem: OrigemItemCatalogo;
    atualizado_em: string;
};

/** Item oferecido para guardar. Em "atualizar", `preco_atual_centavos` é o do catálogo quando a pergunta foi feita. */
export type ItemOfertaCatalogo = Pick<DadosItemCatalogo, "nome" | "unidade" | "preco_centavos"> &
    ({ acao: "criar" } | { acao: "atualizar"; catalogo_item_id: string; preco_atual_centavos: number });

/** Pergunta em aberto na etapa `aguardando_catalogo` da conversa. */
export type PendenciaCatalogo = {
    itens: ItemOfertaCatalogo[];
    /** Chave da mensagem que fez a pergunta. */
    chave_envio: string;
};

export type ItemExistente = Pick<ItemCatalogo, "nome" | "preco_centavos">;

/** Item lido de uma tabela de preços, ainda fora do catálogo. */
export type ItemLido = Pick<DadosItemCatalogo, "nome" | "descricao" | "unidade"> & {
    /** Um por coluna de preço, na ordem de `colunas_preco`; `null` quando a linha não tem aquele preço. */
    precos_centavos: (number | null)[];
    /** Item do catálogo que corresponde a este. */
    existente: ItemExistente | null;
    /** Outra linha anterior da tabela é o mesmo item, com outro preço. */
    repetido: boolean;
};

export type LeituraTabela = { colunas_preco: string[]; itens: ItemLido[] };

/** `conflitos` não foram gravados: o catálogo tem outro preço que não o da conferência. `posicao` é a do pedido. */
export type ResultadoImportacao = {
    criados: number;
    atualizados: number;
    iguais: number;
    conflitos: { posicao: number; existente: ItemExistente }[];
};
