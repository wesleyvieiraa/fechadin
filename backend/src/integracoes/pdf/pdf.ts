export type ProvedorPdf = {
    /** Converte uma página HTML autocontida em PDF: nenhum endereço externo é carregado. */
    converter: (html: string) => Promise<Buffer>;
    encerrar: () => Promise<void>;
};
