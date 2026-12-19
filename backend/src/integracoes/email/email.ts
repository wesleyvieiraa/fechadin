export type MensagemEmail = {
    para: string;
    assunto: string;
    /** Versão sem formatação, para quem não vê HTML. */
    texto: string;
    html: string;
};

export type ProvedorEmail = {
    /** Lança erro quando o servidor recusa ou não responde, para a fila tentar de novo. */
    enviar: (mensagem: MensagemEmail) => Promise<void>;
};
