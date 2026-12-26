import type { AcessoPagina, Periodo, ProvedorBusca, TermoPesquisado } from "./search-console";

/** Estado do provedor falso; os testes mexem direto aqui. */
export const buscaFalsa = {
    configurado: true,
    paginas: [] as AcessoPagina[],
    termos: [] as TermoPesquisado[],
    periodos: [] as Periodo[],
};

export const limparBuscaFalsa = () => {
    Object.assign(buscaFalsa, { configurado: true, paginas: [], termos: [], periodos: [] });
};

export const provedorBuscaFalso: ProvedorBusca = {
    configurado: () => buscaFalsa.configurado,

    buscarPaginas: async (periodo) => {
        buscaFalsa.periodos.push(periodo);

        return buscaFalsa.paginas;
    },

    buscarTermos: async () => buscaFalsa.termos,
};
