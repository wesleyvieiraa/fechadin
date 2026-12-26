import { buscarBlog } from "../../conteudo/posts";

export const dynamic = "force-static";

/** Arquivo `_redirects` do Cloudflare Pages: endereço de post arquivado, com e sem a barra final, para o destino. */
export const GET = async () => {
    const { redirecionamentos } = await buscarBlog();
    const linhas = redirecionamentos.flatMap(({ de, para }) => [
        `${de} ${para} 301`,
        `${de.replace(/\/$/, "")} ${para} 301`,
    ]);

    return new Response(`${linhas.join("\n")}\n`, { headers: { "content-type": "text/plain; charset=utf-8" } });
};
