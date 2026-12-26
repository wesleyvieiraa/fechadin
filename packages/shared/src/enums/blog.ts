export const StatusPost = {
    RASCUNHO: "rascunho",
    PUBLICADO: "publicado",
    ARQUIVADO: "arquivado",
} as const;

export type StatusPost = (typeof StatusPost)[keyof typeof StatusPost];

/** Define o primeiro prazo de revisão do post. */
export const NaturezaPost = {
    SENSIVEL: "sensivel",
    DURADOURO: "duradouro",
} as const;

export type NaturezaPost = (typeof NaturezaPost)[keyof typeof NaturezaPost];

export const NOMES_NATUREZA_POST: Record<NaturezaPost, string> = {
    sensivel: "Sensível: cita preço, norma, imposto ou lei",
    duradouro: "Duradouro: técnica ou conselho",
};

export const TipoBlocoPost = {
    PARAGRAFO: "paragrafo",
    SUBTITULO: "subtitulo",
    LISTA: "lista",
    PASSOS: "passos",
} as const;

export type TipoBlocoPost = (typeof TipoBlocoPost)[keyof typeof TipoBlocoPost];

export const NOMES_TIPO_BLOCO_POST: Record<TipoBlocoPost, string> = {
    paragrafo: "Parágrafo",
    subtitulo: "Subtítulo",
    lista: "Lista",
    passos: "Passos numerados",
};

export const TipoSugestaoPost = {
    MANTER: "manter",
    CONFERIR: "conferir",
    ATUALIZAR: "atualizar",
    JUNTAR: "juntar",
    ARQUIVAR: "arquivar",
} as const;

export type TipoSugestaoPost = (typeof TipoSugestaoPost)[keyof typeof TipoSugestaoPost];

export const SituacaoSugestaoPost = {
    PENDENTE: "pendente",
    ACEITA: "aceita",
    RECUSADA: "recusada",
} as const;

export type SituacaoSugestaoPost = (typeof SituacaoSugestaoPost)[keyof typeof SituacaoSugestaoPost];

export const SituacaoPublicacao = {
    EM_ANDAMENTO: "em_andamento",
    CONCLUIDA: "concluida",
    FALHOU: "falhou",
} as const;

export type SituacaoPublicacao = (typeof SituacaoPublicacao)[keyof typeof SituacaoPublicacao];
