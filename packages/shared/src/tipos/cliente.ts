/** Números calculados dos orçamentos ligados ao cliente. */
type HistoricoCliente = {
    total_orcamentos: number;
    /** Soma dos aprovados, pagos ou não. */
    fechado_centavos: number;
};

/** Linha da lista de clientes. */
export type ResumoCliente = HistoricoCliente & {
    id: string;
    nome: string;
    telefone: string | null;
    /** Orçamentos com pedido de alteração ainda sem versão nova. */
    total_alteracoes: number;
};

export type Cliente = HistoricoCliente & {
    id: string;
    nome: string;
    telefone: string | null;
    email: string | null;
    documento: string | null;
    endereco: string | null;
    criado_em: string;
};
