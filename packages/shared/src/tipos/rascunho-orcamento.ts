import type { DadosItemOrcamento, DadosOrcamento } from "../esquemas/orcamento";

export type ItemRascunho = Omit<DadosItemOrcamento, "valor_unitario_centavos"> & {
    /** `null` enquanto a empresa não informa o preço. */
    valor_unitario_centavos: number | null;
    /** Foto do item no armazenamento. */
    imagem_chave: string | null;
};

/** Orçamento em montagem na conversa; os campos `null` ainda não foram informados. */
export type RascunhoOrcamento = {
    cliente: DadosOrcamento["cliente"];
    itens: ItemRascunho[];
    desconto_centavos: number;
    /** Quando preenchido, vale no lugar de `desconto_centavos` e acompanha a soma dos itens. */
    desconto_percentual: number | null;
    pagamento: string | null;
    validade_dias: number | null;
    observacoes: string;
};
