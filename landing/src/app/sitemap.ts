import type { MetadataRoute } from "next";

import { listarPosts, montarCaminhoPost } from "../conteudo/posts";
import { montarCaminhoRamo, RAMOS } from "../conteudo/ramos";
import { montarUrl } from "../utils/seo";

export const dynamic = "force-static";

type Frequencia = MetadataRoute.Sitemap[number]["changeFrequency"];

const pagina = (caminho: string, prioridade: number, frequencia: Frequencia, alteradoEm?: string) => ({
    url: montarUrl(caminho),
    priority: prioridade,
    changeFrequency: frequencia,
    ...(alteradoEm ? { lastModified: alteradoEm } : {}),
});

/** Só páginas indexáveis: os documentos legais estão em `noindex` enquanto são minutas. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const posts = await listarPosts();

    return [
        pagina("/", 1, "weekly"),
        pagina("/precos/", 0.9, "monthly"),
        pagina("/como-funciona/", 0.8, "monthly"),
        pagina("/gerador-de-orcamento/", 0.9, "monthly"),
        pagina("/modelos/", 0.8, "monthly"),
        pagina("/cadastro/", 0.7, "monthly"),
        ...RAMOS.map((conteudo) => pagina(montarCaminhoRamo(conteudo), 0.8, "monthly")),
        pagina("/blog/", 0.6, "weekly"),
        ...posts.map((post) => pagina(montarCaminhoPost(post), 0.6, "monthly", post.atualizado_em)),
    ];
}
