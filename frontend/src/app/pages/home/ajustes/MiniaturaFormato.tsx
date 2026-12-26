import type { FormatoPdf } from "@fechadin/shared";

import styles from "../../../styles/MiniaturaFormato.module.css";

/** Contorno da folha de cada formato: o de celular é estreito e com as linhas mais grossas. */
export default function MiniaturaFormato({ formato, cor }: { formato: FormatoPdf; cor: string }) {
    return (
        <span className={`${styles.folha} ${styles[formato]}`} style={{ "--cor-marca": cor }} aria-hidden="true">
            <span className={styles.topo} />
            <span className={styles.linha} />
            <span className={styles.linha} />
            <span className={styles.total} />
        </span>
    );
}
