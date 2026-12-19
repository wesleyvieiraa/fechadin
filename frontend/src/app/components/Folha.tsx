import type { ReactNode } from "react";

import styles from "../styles/Folha.module.css";

type PropsFolha = {
    titulo: string;
    /** Posição na página, para as folhas entrarem uma depois da outra. */
    ordem?: number;
    children: ReactNode;
};

/** Seção em forma de folha do talão: cabeçalho separado do conteúdo pelo picote. */
export default function Folha({ titulo, ordem = 0, children }: PropsFolha) {
    return (
        <section className={`${styles.folha} ds-entrada`} style={{ "--ordem": ordem }}>
            <h2>{titulo}</h2>
            <div className={styles.conteudo}>{children}</div>
        </section>
    );
}
