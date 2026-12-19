/** Mensagem que o bot recebeu, já reduzida ao que o sistema usa. */
export type AtualizacaoTelegram = {
    atualizacao_id: number;
    chat_id: string;
    /** `true` só em conversa direta com o bot. */
    privado: boolean;
    texto: string;
};

export class ErroTelegram extends Error {
    /** 422 quando o bot não está configurado; 502 quando o Telegram falha ou recusa. */
    readonly status: 422 | 502;

    constructor(status: 422 | 502, mensagem: string) {
        super(mensagem);

        this.name = "ErroTelegram";
        this.status = status;
    }
}

/** Os métodos lançam `ErroTelegram`; nenhum erro carrega o token do bot. */
export type ProvedorTelegram = {
    configurado: () => boolean;
    /** Nome de usuário do bot, para o link `t.me`. */
    buscarNomeBot: () => Promise<string>;
    /** Mensagens ainda não confirmadas; com `offset`, confirma e descarta as anteriores a ele. */
    buscarAtualizacoes: (offset?: number) => Promise<AtualizacaoTelegram[]>;
    /** Texto simples; o excedente do limite do Telegram é cortado. */
    enviarMensagem: (chatId: string, texto: string) => Promise<void>;
};
