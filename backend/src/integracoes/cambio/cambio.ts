export type CotacaoDolar = {
    /** "2026-12-15". */
    dia: string;
    venda: number;
};

export type ProvedorCambio = {
    /** PTAX de venda mais recente; `null` quando não houve nenhuma nos últimos dias. */
    buscarDolar: () => Promise<CotacaoDolar | null>;
};
