import { type BlocoPost, calcularMinutosLeitura, type ConteudoPost } from "@fechadin/shared";

import styles from "../../../styles/PreviaPost.module.css";
import TextoComLinks from "./TextoComLinks";

const renderizarBloco = (bloco: BlocoPost, posicao: number) => {
    if (bloco.tipo === "subtitulo") {
        return <h4 key={posicao}>{bloco.texto}</h4>;
    }

    if (bloco.tipo === "paragrafo") {
        return (
            <p key={posicao}>
                <TextoComLinks texto={bloco.texto} />
            </p>
        );
    }

    const Lista = bloco.tipo === "passos" ? "ol" : "ul";

    return (
        <Lista key={posicao}>
            {bloco.itens.map((item, linha) => (
                <li key={linha}>
                    <TextoComLinks texto={item} />
                </li>
            ))}
        </Lista>
    );
};

/** O post como sai no site: o cartão da busca do Google e o texto. */
export default function PreviaPost({ conteudo }: { conteudo: ConteudoPost }) {
    return (
        <article className={styles.previa}>
            <p className={styles.google}>
                <b>{conteudo.titulo || "Sem título"}</b>
                <span>{conteudo.descricao}</span>
            </p>
            <h3>{conteudo.titulo || "Sem título"}</h3>
            <p className={styles.leitura}>{calcularMinutosLeitura(conteudo.blocos)} min de leitura</p>
            {conteudo.blocos.map(renderizarBloco)}
        </article>
    );
}
