import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./Pagina.module.css";

type PropsTopo = {
    titulo: string;
    texto: ReactNode;
    /** Páginas entre o início e a atual, para a trilha de navegação. */
    trilha: { nome: string; caminho?: string }[];
    children?: ReactNode;
};

/** Faixa grafite do topo das páginas internas, com a trilha de navegação e o título. */
export default function Topo({ titulo, texto, trilha, children }: PropsTopo) {
    return (
        <section className={styles.topo}>
            <div className={styles.conteudoTopo}>
                <nav aria-label="Você está em">
                    <ol className={styles.trilha}>
                        <li>
                            <Link href="/">Início</Link>
                        </li>
                        {trilha.map(({ nome, caminho }) => (
                            <li key={nome}>{caminho ? <Link href={caminho}>{nome}</Link> : nome}</li>
                        ))}
                    </ol>
                </nav>
                <h1>{titulo}</h1>
                <p>{texto}</p>
                {children}
            </div>
        </section>
    );
}
