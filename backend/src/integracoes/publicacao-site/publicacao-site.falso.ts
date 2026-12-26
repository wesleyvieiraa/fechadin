import { ErroPublicacaoSite, type ExecucaoPublicacao, type ProvedorPublicacaoSite } from "./publicacao-site";

/** Estado do provedor falso; os testes mexem direto aqui. */
export const publicacaoFalsa = {
    configurado: true,
    disparos: 0,
    recusar: false,
    execucao: null as ExecucaoPublicacao | null,
};

export const limparPublicacaoFalsa = () => {
    Object.assign(publicacaoFalsa, { configurado: true, disparos: 0, recusar: false, execucao: null });
};

export const provedorPublicacaoFalso: ProvedorPublicacaoSite = {
    configurado: () => publicacaoFalsa.configurado,

    disparar: async () => {
        if (publicacaoFalsa.recusar) {
            throw new ErroPublicacaoSite("O GitHub recusou o pedido: o token não é válido ou venceu.");
        }

        publicacaoFalsa.disparos += 1;

        return new Date();
    },

    buscarExecucao: async () => publicacaoFalsa.execucao,
};
