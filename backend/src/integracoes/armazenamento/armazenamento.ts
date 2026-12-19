/** Etiquetas gravadas no objeto; no S3 viram tags, que as regras de lifecycle do bucket usam como filtro. */
export type EtiquetasArquivo = Record<string, string>;

export type ProvedorArmazenamento = {
    enviar: (chave: string, conteudo: Buffer, tipo: string, etiquetas?: EtiquetasArquivo) => Promise<void>;
    /** Envia um arquivo do disco sem carregá-lo inteiro na memória. */
    enviarArquivo: (chave: string, caminho: string, tipo: string) => Promise<void>;
    /** Lança erro quando o arquivo não existe. */
    ler: (chave: string) => Promise<Buffer>;
    /** Não lança erro quando o arquivo já não existe. */
    remover: (chave: string) => Promise<void>;
    /** Chaves de todos os arquivos que começam com o prefixo, que termina em `/`. */
    listar: (prefixo: string) => Promise<string[]>;
    /** URL temporária de leitura; não confere se o arquivo existe. */
    assinarUrl: (chave: string) => Promise<string>;
};

export const VALIDADE_URL_SEGUNDOS = 15 * 60;

/** Tag da mídia recebida na conversa; a regra de lifecycle do bucket apaga esses objetos depois de 30 dias. */
export const ETIQUETAS_MIDIA_BRUTA: EtiquetasArquivo = { retencao: "midia_bruta" };
