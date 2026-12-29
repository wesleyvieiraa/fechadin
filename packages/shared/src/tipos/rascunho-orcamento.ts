import type { CondicoesCobranca } from "../esquemas/cobranca";
import type { DadosItemOrcamento, DadosOrcamento } from "../esquemas/orcamento";

/** De onde o sistema tirou o preço do item, com o valor daquele momento. */
export type OrigemPreco =
    | {
          tipo: "catalogo";
          catalogo_item_id: string;
          /** Como o item se chama no catálogo. */
          nome: string;
          /** Descrição do pedido que levou ao item. */
          termo: string;
          preco_centavos: number;
      }
    | { tipo: "orcamento"; numero: number; preco_centavos: number };

export type ItemRascunho = Omit<DadosItemOrcamento, "valor_unitario_centavos" | "desconto_centavos"> & {
    /** `null` enquanto a empresa não informa o preço. */
    valor_unitario_centavos: number | null;
    /** Desconto sobre o item inteiro; ausente nos rascunhos gravados antes deste campo. */
    desconto_centavos?: number;
    /** Quando preenchido, vale no lugar de `desconto_centavos` e acompanha o valor do item. */
    desconto_percentual?: number | null;
    /** Foto do item no armazenamento. */
    imagem_chave: string | null;
    /** Ausente quando a própria pessoa disse o preço. */
    origem_preco?: OrigemPreco | null;
};

/** Orçamento em montagem na conversa; os campos `null` ainda não foram informados. */
export type RascunhoOrcamento = {
    cliente: DadosOrcamento["cliente"];
    itens: ItemRascunho[];
    desconto_centavos: number;
    /** Quando preenchido, vale no lugar de `desconto_centavos` e acompanha a soma dos itens. */
    desconto_percentual: number | null;
    pagamento: string | null;
    /** Ausentes nos rascunhos gravados antes destes campos. */
    parcelas?: number | null;
    acrescimo_percentual?: number | null;
    /** Com ele, `pagamento` é escrito pelo sistema. */
    cobranca?: CondicoesCobranca | null;
    /** A pessoa não disse como recebe, e o pagamento veio dos últimos orçamentos dela. */
    pagamento_do_costume?: boolean;
    validade_dias: number | null;
    observacoes: string;
};

/** Um dos orçamentos em montagem na conversa. */
export type RascunhoConversa = {
    /** O que distingue este dos outros ("Sem preenchimento"); vazio quando não precisa. */
    titulo: string;
    /** Orçamento já gerado que este altera; `null` quando é novo. */
    orcamento_id: string | null;
    rascunho: RascunhoOrcamento;
};
