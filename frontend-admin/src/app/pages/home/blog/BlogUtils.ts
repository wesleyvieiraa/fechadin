import {
    type DadosPost,
    type DadosTemaBlog,
    formatarDia,
    montarCaminhoPost,
    NaturezaPost,
    NOMES_NATUREZA_POST,
    NOMES_RAMO_ATIVIDADE,
    PAGINAS_SITE,
    type Post,
    type PostResumo,
    SITUACOES_POST,
    type SituacaoPost,
    type StatusPost,
    TipoBlocoPost,
    type TipoSugestaoPost,
} from "@fechadin/shared";
import type { ComponentProps } from "react";
import type { DefaultValues } from "react-hook-form";

import type Carimbo from "../../../components/Carimbo";
import type { OpcaoSituacao } from "../../../components/FiltroSituacao";
import { Constants } from "../../../utils/Constants";

type PropsCarimbo = ComponentProps<typeof Carimbo>;

const FORMATO_INTEIRO = new Intl.NumberFormat("pt-BR");
const FORMATO_POSICAO = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

const ROTULOS_SITUACAO: Record<SituacaoPost, string> = {
    todas: "Todos",
    rascunho: "Rascunhos",
    publicado: "Publicados",
    arquivado: "Arquivados",
    revisar: "Para revisar",
};

export const OPCOES_SITUACAO: OpcaoSituacao<SituacaoPost>[] = SITUACOES_POST.map((valor) => ({
    valor,
    rotulo: ROTULOS_SITUACAO[valor],
}));

export const CARIMBOS_STATUS: Record<StatusPost, PropsCarimbo> = {
    rascunho: { rotulo: "Rascunho", variante: "neutro" },
    publicado: { rotulo: "Publicado", variante: "sucesso" },
    arquivado: { rotulo: "Arquivado", variante: "neutro" },
};

export const CARIMBOS_SUGESTAO: Record<TipoSugestaoPost, PropsCarimbo> = {
    manter: { rotulo: "Manter", variante: "sucesso" },
    conferir: { rotulo: "Conferir", variante: "alerta" },
    atualizar: { rotulo: "Atualizar", variante: "marca" },
    juntar: { rotulo: "Juntar", variante: "marca" },
    arquivar: { rotulo: "Arquivar", variante: "erro" },
};

export const OPCOES_NATUREZA = Object.values(NaturezaPost).map((valor) => ({
    valor,
    rotulo: NOMES_NATUREZA_POST[valor],
}));

export const OPCOES_RAMO = Object.entries(NOMES_RAMO_ATIVIDADE).map(([valor, rotulo]) => ({ valor, rotulo }));

/** Lê a situação da URL; valor desconhecido volta para "todas". */
export const lerSituacao = (valor: string | null): SituacaoPost => {
    return SITUACOES_POST.find((situacao) => situacao === valor) ?? "todas";
};

export const formatarNumero = (valor: number) => FORMATO_INTEIRO.format(valor);

export const formatarPosicao = (posicao: number | null) => {
    return posicao === null ? "-" : FORMATO_POSICAO.format(posicao);
};

/** Dia "2027-06-18" como "18/06/2027". */
export const formatarPrazo = (dia: string | null) => (dia ? formatarDia(`${dia}T12:00:00-03:00`) : "-");

export const estaAtrasado = ({ revisar_em }: Pick<PostResumo, "revisar_em">, hoje: string) => {
    return revisar_em !== null && revisar_em <= hoje;
};

export const montarUrlPost = ({ endereco }: Pick<PostResumo, "endereco">) => {
    return `${Constants.urlSite}${montarCaminhoPost(endereco)}`;
};

type OpcaoPagina = { valor: string; rotulo: string };

/** Páginas do site e posts no ar, como opções de link. */
export const montarOpcoesPagina = (posts: PostResumo[]): OpcaoPagina[] => [
    ...PAGINAS_SITE.map(({ caminho, nome }) => ({ valor: caminho, rotulo: nome })),
    ...posts.map((post) => ({ valor: montarCaminhoPost(post.endereco), rotulo: `Post: ${post.titulo}` })),
];

export const descreverPagina = (caminho: string, opcoes: OpcaoPagina[]) => {
    return opcoes.find(({ valor }) => valor === caminho)?.rotulo ?? caminho;
};

export const valoresIniciaisPost = (post?: Post): DefaultValues<DadosPost> => ({
    endereco: post?.endereco ?? "",
    natureza: post?.natureza ?? NaturezaPost.DURADOURO,
    titulo: post?.conteudo.titulo ?? "",
    descricao: post?.conteudo.descricao ?? "",
    resumo: post?.conteudo.resumo ?? "",
    blocos: post?.conteudo.blocos ?? [{ tipo: TipoBlocoPost.PARAGRAFO, texto: "" }],
});

export const valoresIniciaisTema = (tema?: Partial<DadosTemaBlog>): DadosTemaBlog => ({
    titulo: tema?.titulo ?? "",
    palavra_chave: tema?.palavra_chave ?? "",
    ramo: tema?.ramo ?? null,
    observacoes: tema?.observacoes ?? "",
});
