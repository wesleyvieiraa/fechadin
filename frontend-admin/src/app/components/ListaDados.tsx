import type { ReactNode } from "react";

import styles from "../styles/ListaDados.module.css";

type PropsListaDados = {
    dados: { rotulo: string; valor: ReactNode }[];
};

/** Pares de rótulo e valor, um por linha. */
export default function ListaDados({ dados }: PropsListaDados) {
    return (
        <dl className={styles.lista}>
            {dados.map(({ rotulo, valor }) => (
                <div key={rotulo} className={styles.dado}>
                    <dt>{rotulo}</dt>
                    <dd>{valor}</dd>
                </div>
            ))}
        </dl>
    );
}
