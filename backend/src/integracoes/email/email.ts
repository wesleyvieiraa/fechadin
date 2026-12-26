/** Imagem embutida na mensagem, usada no HTML como `cid:<cid>`. */
export type ImagemEmail = { cid: string; nome: string; conteudo: Buffer };

export type MensagemEmail = {
    para: string;
    assunto: string;
    /** Versão sem formatação, para quem não vê HTML. */
    texto: string;
    html: string;
    imagens: ImagemEmail[];
};

export type ProvedorEmail = {
    /** Lança erro quando o servidor recusa ou não responde, para a fila tentar de novo. */
    enviar: (mensagem: MensagemEmail) => Promise<void>;
};
