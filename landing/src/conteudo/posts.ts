import { type BlogPublicado, montarCaminhoPost as montarCaminho, type PostPublicado } from "@fechadin/shared";
import { cache } from "react";

import { URL_API } from "../utils/constantes";

const CAMINHO_API = "/site/blog/posts";

/**
 * Posts publicados e redirecionamentos dos arquivados, lidos da API durante o build. Lança quando a API não responde:
 * o build para e o site no ar continua como está.
 */
export const buscarBlog = cache(async (): Promise<BlogPublicado> => {
    const endereco = `${URL_API}${CAMINHO_API}`;
    let resposta: Response;

    try {
        resposta = await fetch(endereco);
    } catch (erro) {
        throw new Error(`Sem resposta da API do blog em ${endereco}. Ela precisa estar no ar durante o build.`, {
            cause: erro,
        });
    }

    if (!resposta.ok) {
        throw new Error(`A API do blog em ${endereco} respondeu ${resposta.status}.`);
    }

    return (await resposta.json()) as BlogPublicado;
});

export const listarPosts = async (): Promise<PostPublicado[]> => (await buscarBlog()).posts;

export const montarCaminhoPost = ({ endereco }: Pick<PostPublicado, "endereco">) => montarCaminho(endereco);
