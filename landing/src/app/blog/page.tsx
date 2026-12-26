import { calcularMinutosLeitura, type PostPublicado } from "@fechadin/shared";
import Link from "next/link";

import { listarPosts, montarCaminhoPost } from "../../conteudo/posts";
import { URL_SITE } from "../../utils/constantes";
import { montarMetadata, montarTrilha, montarUrl } from "../../utils/seo";
import Cabecalho from "../_componentes/Cabecalho";
import ChamadaFinal from "../_componentes/ChamadaFinal";
import DadosEstruturados from "../_componentes/DadosEstruturados";
import styles from "../_componentes/Pagina.module.css";
import Rodape from "../_componentes/Rodape";
import Topo from "../_componentes/Topo";
import { formatarDataPost } from "./data-post";

const CAMINHO = "/blog/";

export const metadata = montarMetadata({
    titulo: "Blog do FechaDin - orçamento, preço e fechamento para prestadores",
    descricao:
        "Guias práticos para quem vive de serviço: como fazer orçamento, calcular preço, fechar mais e receber mais rápido.",
    caminho: CAMINHO,
});

const montarBlog = (posts: PostPublicado[]) => ({
    "@type": "Blog",
    name: "Blog do FechaDin",
    url: montarUrl(CAMINHO),
    inLanguage: "pt-BR",
    publisher: { "@id": `${URL_SITE}/#empresa` },
    blogPost: posts.map((post) => ({
        "@type": "BlogPosting",
        headline: post.titulo,
        url: montarUrl(montarCaminhoPost(post)),
    })),
});

export default async function BlogPage() {
    const posts = await listarPosts();

    return (
        <>
            <DadosEstruturados blocos={[montarBlog(posts), montarTrilha([{ nome: "Blog", caminho: CAMINHO }])]} />
            <Cabecalho />
            <main>
                <Topo
                    titulo="Blog"
                    texto="Orçamento, preço e fechamento, sem enrolação. Para quem vive de serviço."
                    trilha={[{ nome: "Blog" }]}
                />

                <section className={styles.secao}>
                    {posts.length === 0 ? <p>Estamos escrevendo os próximos artigos. Volte em breve.</p> : null}
                    <ul className={styles.cartoes}>
                        {posts.map((post) => (
                            <li key={post.endereco}>
                                <Link href={montarCaminhoPost(post)} className={styles.cartao}>
                                    <small>
                                        {formatarDataPost(post.publicado_em)} - {calcularMinutosLeitura(post.blocos)}{" "}
                                        min de leitura
                                    </small>
                                    <h2>{post.titulo}</h2>
                                    <p>{post.resumo}</p>
                                    <span className={styles.saibaMais}>Ler o artigo</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>

                <ChamadaFinal />
            </main>
            <Rodape />
        </>
    );
}
