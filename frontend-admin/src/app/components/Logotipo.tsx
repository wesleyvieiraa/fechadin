import { NOME_PRODUTO, SIMBOLO_MARCA } from "@fechadin/shared";

import styles from "../styles/Logotipo.module.css";

type PropsLogotipo = {
    /** Versão para fundo escuro. */
    invertido?: boolean;
    somenteSimbolo?: boolean;
};

export default function Logotipo({ invertido = false, somenteSimbolo = false }: PropsLogotipo) {
    return (
        <span
            className={`${styles.logotipo} ${invertido ? styles.invertido : ""}`}
            role="img"
            aria-label={NOME_PRODUTO}
        >
            <svg className={styles.simbolo} viewBox="0 0 48 48" aria-hidden="true">
                <path className={styles.folha} d={SIMBOLO_MARCA.folha} />
                <path className={styles.picote} d={SIMBOLO_MARCA.picote} />
                <path className={styles.visto} d={SIMBOLO_MARCA.visto} />
            </svg>

            {somenteSimbolo ? null : (
                <span className={styles.nome} aria-hidden="true">
                    Fecha<span className={styles.din}>Din</span>
                </span>
            )}
        </span>
    );
}
