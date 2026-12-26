export type SituacaoExecucao = "em_andamento" | "concluida" | "falhou" | "cancelada";

export type ExecucaoPublicacao = { id: string; situacao: SituacaoExecucao };

export class ErroPublicacaoSite extends Error {
    constructor(mensagem: string) {
        super(mensagem);

        this.name = "ErroPublicacaoSite";
    }
}

/** Build e deploy da landing. Os métodos lançam `ErroPublicacaoSite`, sem o token na mensagem. */
export type ProvedorPublicacaoSite = {
    configurado: () => boolean;
    /** Pede a publicação e devolve a hora do pedido no relógio do provedor. */
    disparar: () => Promise<Date>;
    /** Pelo id ou, sem ele, a primeira execução pedida a partir de `desde`; `null` enquanto ela não aparece. */
    buscarExecucao: (busca: { id: string | null; desde: Date }) => Promise<ExecucaoPublicacao | null>;
};
