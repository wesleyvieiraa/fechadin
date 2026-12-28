export const TarefaIa = {
    CORRECAO_TEXTO: "correcao_texto",
    TRANSCRICAO: "transcricao",
    CLASSIFICACAO_IMAGEM: "classificacao_imagem",
    EXTRACAO_ORCAMENTO: "extracao_orcamento",
    EDICAO_ORCAMENTO: "edicao_orcamento",
    EMBEDDING: "embedding",
    CORRESPONDENCIA_CATALOGO: "correspondencia_catalogo",
    RESPOSTA_CATALOGO: "resposta_catalogo",
    IMPORTACAO_CATALOGO: "importacao_catalogo",
    REDACAO_POST: "redacao_post",
    REVISAO_POST: "revisao_post",
} as const;

export type TarefaIa = (typeof TarefaIa)[keyof typeof TarefaIa];

export const NOMES_TAREFA_IA: Record<TarefaIa, string> = {
    correcao_texto: "Correção de texto",
    transcricao: "Transcrição de áudio",
    classificacao_imagem: "Classificação de imagens",
    extracao_orcamento: "Extração do orçamento",
    edicao_orcamento: "Edição do orçamento",
    embedding: "Busca por significado (embedding)",
    correspondencia_catalogo: "Correspondência com o catálogo",
    resposta_catalogo: "Resposta sobre guardar no catálogo",
    importacao_catalogo: "Leitura da tabela de preços",
    redacao_post: "Redação de post do blog",
    revisao_post: "Revisão de post do blog",
};
