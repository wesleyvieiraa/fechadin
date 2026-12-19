import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { type BlocoPost, buscarPost, montarCaminhoPost, type Post, POSTS } from "../../../conteudo/posts";
import { URL_SITE } from "../../../utils/constantes";
import { IMAGEM_COMPARTILHAMENTO, montarMetadata, montarTrilha, montarUrl } from "../../../utils/seo";
import Cabecalho from "../../_componentes/Cabecalho";
import estilosChamada from "../../_componentes/Chamada.module.css";
import DadosEstruturados from "../../_componentes/DadosEstruturados";
import styles from "../../_componentes/Pagina.module.css";
import Rodape from "../../_componentes/Rodape";
import Topo from "../../_componentes/Topo";
import { formatarDataPost } from "../data-post";
import estilosPost from "./Post.module.css";

type PropsPaginaPost = { params: Promise<{ endereco_post: string }> };

export const dynamicParams = false;

export const generateStaticParams = () => POSTS.map((post) => ({ endereco_post: post.endereco }));

const obterPost = async (params: PropsPaginaPost["params"]): Promise<Post> => {
    const post = buscarPost((await params).endereco_post);

    if (!post) {
        notFound();
    }

    return post;
};

export const generateMetadata = async ({ params }: PropsPaginaPost): Promise<Metadata> => {
    const post = await obterPost(params);

    return montarMetadata({
        titulo: `${post.titulo} - FechaDin`,
        descricao: post.descricao,
        caminho: montarCaminhoPost(post),
        tipo: "article",
        publicadoEm: post.publicado_em,
    });
};

const renderizarBloco = (bloco: BlocoPost, posicao: number) => {
    if (bloco.tipo === "subtitulo") {
        return <h2 key={posicao}>{bloco.texto}</h2>;
    }

    if (bloco.tipo === "lista") {
        return (
            <ul key={posicao}>
                {bloco.itens.map((item) => (
                    <li key={item}>{item}</li>
                ))}
            </ul>
        );
    }

    if (bloco.tipo === "passos") {
        return (
            <ol key={posicao}>
                {bloco.itens.map((item) => (
                    <li key={item}>{item}</li>
                ))}
            </ol>
        );
    }

    return <p key={posicao}>{bloco.texto}</p>;
};

export default async function PostPage({ params }: PropsPaginaPost) {
    const post = await obterPost(params);
    const caminho = montarCaminhoPost(post);
    const outros = POSTS.filter((outro) => outro.endereco !== post.endereco);
    const artigo = {
        "@type": "BlogPosting",
        headline: post.titulo,
        description: post.descricao,
        url: montarUrl(caminho),
        mainEntityOfPage: montarUrl(caminho),
        datePublished: post.publicado_em,
        dateModified: post.atualizado_em,
        inLanguage: "pt-BR",
        image: montarUrl(IMAGEM_COMPARTILHAMENTO.url),
        author: { "@id": `${URL_SITE}/#empresa` },
        publisher: { "@id": `${URL_SITE}/#empresa` },
    };

    return (
        <>
            <DadosEstruturados
                blocos={[
                    artigo,
                    montarTrilha([
                        { nome: "Blog", caminho: "/blog/" },
                        { nome: post.titulo, caminho },
                    ]),
                ]}
            />
            <Cabecalho />
            <main>
                <Topo
                    titulo={post.titulo}
                    texto={`${formatarDataPost(post.publicado_em)} - ${post.minutos_leitura} min de leitura`}
                    trilha={[{ nome: "Blog", caminho: "/blog/" }, { nome: "Artigo" }]}
                />

                <article className={styles.secao}>
                    <div className={`${styles.texto} ${estilosPost.corpo}`}>{post.blocos.map(renderizarBloco)}</div>

                    <aside className={estilosPost.chamada}>
                        <h2>Orçamento pronto pelo WhatsApp</h2>
                        <p>Mande um áudio e receba o PDF com a sua marca em menos de um minuto.</p>
                        <div className={estilosPost.acoes}>
                            <Link href="/cadastro/" className={estilosChamada.chamada}>
                                Começar grátis
                            </Link>
                            <Link href="/gerador-de-orcamento/">Testar o gerador grátis</Link>
                        </div>
                    </aside>
                </article>

                <section className={styles.faixaClara}>
                    <div className={styles.secao}>
                        <div className={styles.cabecalhoSecao}>
                            <h2>Leia também</h2>
                        </div>
                        <ul className={styles.cartoes}>
                            {outros.map((outro) => (
                                <li key={outro.endereco}>
                                    <Link href={montarCaminhoPost(outro)} className={styles.cartao}>
                                        <h3>{outro.titulo}</h3>
                                        <p>{outro.resumo}</p>
                                        <span className={styles.saibaMais}>Ler o artigo</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>
            </main>
            <Rodape />
        </>
    );
}
