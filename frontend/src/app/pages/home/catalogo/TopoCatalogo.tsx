import type { ReactNode } from "react";

import LinkVoltar from "../../../components/LinkVoltar";
import styles from "../../../styles/ListaCatalogo.module.css";

/** Título da tela; a seta só aparece no celular, onde o catálogo abre pelos ajustes. */
export default function TopoCatalogo({ children }: { children?: ReactNode }) {
    return (
        <div className={styles.cabecalho}>
            <LinkVoltar para="/ajustes" rotulo="Voltar para ajustes" className={styles.voltar} />
            <h1>Catálogo</h1>
            {children}
        </div>
    );
}
