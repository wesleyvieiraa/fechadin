import type {
    DadosPost,
    DadosTemaBlog,
    FiltrosPosts,
    ListaPosts,
    Post,
    PublicacaoSite,
    ResumoBlog,
    SugestaoPost,
    TemaBlog,
    TermosBusca,
} from "@fechadin/shared";

import { api } from "./api";

export const getResumo = async () => (await api.get<ResumoBlog>("/blog/resumo")).data;

export const getBuscas = async () => (await api.get<TermosBusca>("/blog/buscas")).data;

export const publicarSite = async () => (await api.post<PublicacaoSite>("/blog/publicacoes")).data;

export const getPosts = async (filtros: FiltrosPosts) => {
    const resposta = await api.post<ListaPosts>("/blog/posts/list", filtros);

    return resposta.data;
};

export const getPost = async (postId: string) => (await api.get<Post>(`/blog/posts/${postId}`)).data;

export const createPost = async (dados: DadosPost) => (await api.post<Post>("/blog/posts", dados)).data;

export const updatePost = async (postId: string, dados: DadosPost) => {
    const resposta = await api.patch<Post>(`/blog/posts/${postId}`, dados);

    return resposta.data;
};

export const definirPrazo = async (postId: string, revisarEm: string) => {
    const resposta = await api.patch<Post>(`/blog/posts/${postId}/prazo`, { revisar_em: revisarEm });

    return resposta.data;
};

export const descartarAlteracoes = async (postId: string) => {
    const resposta = await api.post<Post>(`/blog/posts/${postId}/descartar`);

    return resposta.data;
};

export const publicarPost = async (postId: string) => {
    const resposta = await api.post<Post>(`/blog/posts/${postId}/publicar`);

    return resposta.data;
};

export const arquivarPost = async (postId: string, redirecionarPara: string | null) => {
    const resposta = await api.post<Post>(`/blog/posts/${postId}/arquivar`, { redirecionar_para: redirecionarPara });

    return resposta.data;
};

export const desarquivarPost = async (postId: string) => {
    const resposta = await api.post<Post>(`/blog/posts/${postId}/desarquivar`);

    return resposta.data;
};

export const destroyPost = async (postId: string) => {
    await api.delete(`/blog/posts/${postId}`);
};

export const getTemas = async () => (await api.get<TemaBlog[]>("/blog/temas")).data;

export const createTema = async (dados: DadosTemaBlog) => (await api.post<TemaBlog[]>("/blog/temas", dados)).data;

export const updateTema = async (temaId: string, dados: DadosTemaBlog) => {
    const resposta = await api.patch<TemaBlog[]>(`/blog/temas/${temaId}`, dados);

    return resposta.data;
};

export const ordenarTemas = async (temaIds: string[]) => {
    const resposta = await api.post<TemaBlog[]>("/blog/temas/ordenar", { tema_ids: temaIds });

    return resposta.data;
};

export const gerarPost = async (temaId: string) => {
    const resposta = await api.post<TemaBlog[]>(`/blog/temas/${temaId}/gerar`);

    return resposta.data;
};

export const destroyTema = async (temaId: string) => {
    await api.delete(`/blog/temas/${temaId}`);
};

export const getSugestoes = async () => (await api.get<SugestaoPost[]>("/blog/sugestoes")).data;

export const decidirSugestao = async (sugestaoId: string, aceitar: boolean) => {
    const resposta = await api.post<SugestaoPost[]>(`/blog/sugestoes/${sugestaoId}/${aceitar ? "aceitar" : "recusar"}`);

    return resposta.data;
};
