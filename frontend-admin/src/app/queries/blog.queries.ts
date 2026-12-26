import type { DadosPost, DadosTemaBlog, FiltrosPosts, Post, TemaBlog } from "@fechadin/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as BlogCrud from "../crud/blog.crud";
import { alertaErroApi } from "../utils/alerts";

export const chavesBlog = {
    todos: ["blog"] as const,
    resumo: ["blog", "resumo"] as const,
    buscas: ["blog", "buscas"] as const,
    temas: ["blog", "temas"] as const,
    sugestoes: ["blog", "sugestoes"] as const,
    posts: (filtros: FiltrosPosts) => ["blog", "posts", filtros] as const,
    post: (postId: string) => ["blog", "post", postId] as const,
};

const FILTROS_NO_AR: FiltrosPosts = {
    busca: "",
    page: 1,
    rows: 100,
    situacao: "publicado",
    ordenar_por: "titulo",
    direcao: "asc",
};

export const useResumoBlog = () => useQuery({ queryKey: chavesBlog.resumo, queryFn: BlogCrud.getResumo });

export const useBuscasBlog = () => useQuery({ queryKey: chavesBlog.buscas, queryFn: BlogCrud.getBuscas });

export const useListaPosts = (filtros: FiltrosPosts) => {
    return useQuery({
        queryKey: chavesBlog.posts(filtros),
        queryFn: () => BlogCrud.getPosts(filtros),
        placeholderData: keepPreviousData,
    });
};

/** Posts no ar, para escolher link e destino de redirecionamento. */
export const usePostsNoAr = () => useListaPosts(FILTROS_NO_AR);

export const usePost = (postId: string) => {
    return useQuery({ queryKey: chavesBlog.post(postId), queryFn: () => BlogCrud.getPost(postId) });
};

export const useTemasBlog = () => useQuery({ queryKey: chavesBlog.temas, queryFn: BlogCrud.getTemas });

export const useSugestoesBlog = () => useQuery({ queryKey: chavesBlog.sugestoes, queryFn: BlogCrud.getSugestoes });

/** Um post mexe na lista, nas sugestões, nos temas e no resumo: invalida o módulo inteiro. */
const useInvalidarBlog = () => {
    const queryClient = useQueryClient();

    return () => queryClient.invalidateQueries({ queryKey: chavesBlog.todos });
};

const useMudancaPost = <Variaveis>(mutationFn: (variaveis: Variaveis) => Promise<Post>) => {
    const queryClient = useQueryClient();
    const invalidar = useInvalidarBlog();

    return useMutation({
        mutationFn,
        onSuccess: (post) => {
            queryClient.setQueryData(chavesBlog.post(post.id), post);

            return invalidar();
        },
        onError: alertaErroApi,
    });
};

export const useCriarPost = () => useMudancaPost(BlogCrud.createPost);

export const useEditarPost = (postId: string) => {
    return useMudancaPost((dados: DadosPost) => BlogCrud.updatePost(postId, dados));
};

export const useDefinirPrazo = (postId: string) => {
    return useMudancaPost((revisarEm: string) => BlogCrud.definirPrazo(postId, revisarEm));
};

export const useDescartarAlteracoes = () => useMudancaPost(BlogCrud.descartarAlteracoes);

export const usePublicarPost = () => useMudancaPost(BlogCrud.publicarPost);

export const useArquivarPost = (postId: string) => {
    return useMudancaPost((redirecionarPara: string | null) => BlogCrud.arquivarPost(postId, redirecionarPara));
};

export const useDesarquivarPost = () => useMudancaPost(BlogCrud.desarquivarPost);

export const useExcluirPost = () => {
    const invalidar = useInvalidarBlog();

    return useMutation({ mutationFn: BlogCrud.destroyPost, onSuccess: invalidar, onError: alertaErroApi });
};

export const usePublicarSite = () => {
    const invalidar = useInvalidarBlog();

    return useMutation({ mutationFn: BlogCrud.publicarSite, onSuccess: invalidar, onError: alertaErroApi });
};

const useMudancaTemas = <Variaveis>(mutationFn: (variaveis: Variaveis) => Promise<TemaBlog[]>) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn,
        onSuccess: (temas) => {
            queryClient.setQueryData(chavesBlog.temas, temas);

            return queryClient.invalidateQueries({ queryKey: chavesBlog.resumo });
        },
        onError: alertaErroApi,
    });
};

export const useSalvarTema = (temaId?: string) => {
    return useMudancaTemas((dados: DadosTemaBlog) =>
        temaId ? BlogCrud.updateTema(temaId, dados) : BlogCrud.createTema(dados),
    );
};

export const useOrdenarTemas = () => useMudancaTemas(BlogCrud.ordenarTemas);

export const useGerarPost = () => useMudancaTemas(BlogCrud.gerarPost);

export const useExcluirTema = () => {
    const invalidar = useInvalidarBlog();

    return useMutation({ mutationFn: BlogCrud.destroyTema, onSuccess: invalidar, onError: alertaErroApi });
};

export const useDecidirSugestao = () => {
    const invalidar = useInvalidarBlog();

    return useMutation({
        mutationFn: ({ sugestaoId, aceitar }: { sugestaoId: string; aceitar: boolean }) =>
            BlogCrud.decidirSugestao(sugestaoId, aceitar),
        onSuccess: invalidar,
        onError: alertaErroApi,
    });
};
