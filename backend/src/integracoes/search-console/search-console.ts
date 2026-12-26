export type NumerosBusca = { cliques: number; impressoes: number; posicao: number };

export type AcessoPagina = NumerosBusca & {
    /** Caminho no site: "/blog/meu-post/". */
    caminho: string;
    dia: string;
};

export type TermoPesquisado = NumerosBusca & { termo: string };

export type Periodo = { inicio: string; fim: string };

export class ErroSearchConsole extends Error {
    constructor(mensagem: string) {
        super(mensagem);

        this.name = "ErroSearchConsole";
    }
}

/** Os métodos lançam `ErroSearchConsole`, sem a credencial na mensagem. */
export type ProvedorBusca = {
    configurado: () => boolean;
    /** Uma linha por página e dia; dia sem impressão não vem. */
    buscarPaginas: (periodo: Periodo, trechoEndereco: string) => Promise<AcessoPagina[]>;
    /** Termos do site inteiro no período, dos mais clicados para os menos. */
    buscarTermos: (periodo: Periodo) => Promise<TermoPesquisado[]>;
};
