import type {
    NaturezaPost,
    SituacaoPublicacao,
    SituacaoSugestaoPost,
    StatusPost,
    TipoSugestaoPost,
} from "../enums/blog";
import type { RamoAtividade } from "../enums/ramo-atividade";
import type { ConteudoPost, SituacaoPost } from "../esquemas/blog";
import type { PaginaResultado } from "./listagem";

/** Soma do Search Console no período; `posicao` é a média ponderada pelas impressões. */
export type AcessosPost = { cliques: number; impressoes: number; posicao: number | null };

export type PostResumo = {
    id: string;
    endereco: string;
    titulo: string;
    status: StatusPost;
    natureza: NaturezaPost;
    /** O texto em edição é diferente do publicado. */
    tem_alteracoes: boolean;
    gerado_por_ia: boolean;
    publicado_em: string | null;
    /** Dia da próxima revisão, "2027-06-18"; `null` fora do site. */
    revisar_em: string | null;
    /** Últimos 90 dias. */
    acessos: AcessosPost;
    atualizado_em: string;
};

export type ListaPosts = PaginaResultado<PostResumo> & {
    /** Quantos posts há em cada situação, sem a busca. */
    contagens: Record<SituacaoPost, number>;
};

export type SugestaoPost = {
    id: string;
    post_id: string;
    post_titulo: string;
    post_endereco: string;
    tipo: TipoSugestaoPost;
    situacao: SituacaoSugestaoPost;
    motivo: string;
    /** Parte do texto que levou à sugestão; vazio quando ela vale para o post inteiro. */
    trecho: string;
    /** Texto novo: do próprio post em "atualizar" e do post de destino em "juntar". */
    conteudo: ConteudoPost | null;
    /** O que a sugestão cita e precisa ser conferido antes de aceitar. */
    afirmacoes: string[];
    /** Texto que `conteudo` substitui. */
    conteudo_atual: ConteudoPost | null;
    /** Para onde vai o endereço antigo em "juntar" e "arquivar"; `null` vira 404. */
    redirecionar_para: string | null;
    criado_em: string;
};

export type Post = PostResumo & {
    conteudo: ConteudoPost;
    conteudo_publicado: ConteudoPost | null;
    /** O que a IA citou e ninguém conferiu: preços, normas, impostos. */
    afirmacoes: string[];
    redirecionar_para: string | null;
    /** Posts publicados com link para este. */
    citado_por: { id: string; titulo: string }[];
    sugestao: SugestaoPost | null;
};

export type TemaBlog = {
    id: string;
    titulo: string;
    palavra_chave: string;
    ramo: RamoAtividade | null;
    observacoes: string;
    /** A IA está escrevendo o post deste tema agora. */
    gerando: boolean;
};

export type PublicacaoSite = {
    id: string;
    situacao: SituacaoPublicacao;
    erro: string | null;
    administrador_nome: string | null;
    criado_em: string;
    concluida_em: string | null;
};

export type ResumoBlog = {
    /** Sem as credenciais do servidor, publicar só grava o texto. */
    publicacao_configurada: boolean;
    busca_configurada: boolean;
    ultima_publicacao: PublicacaoSite | null;
    /** Posts publicados com o prazo de revisão vencido. */
    posts_atrasados: number;
    sugestoes_pendentes: number;
    temas_pendentes: number;
};

export type TermoBusca = {
    termo: string;
    cliques: number;
    impressoes: number;
    posicao: number;
};

export type TermosBusca = {
    termos: TermoBusca[];
    /** Última leitura do Search Console; `null` antes da primeira. */
    sincronizado_em: string | null;
};

/** Post como a landing recebe no build. */
export type PostPublicado = ConteudoPost & {
    endereco: string;
    /** "2026-12-18". */
    publicado_em: string;
    atualizado_em: string;
};

export type BlogPublicado = {
    /** Mais recentes primeiro. */
    posts: PostPublicado[];
    redirecionamentos: { de: string; para: string }[];
};
