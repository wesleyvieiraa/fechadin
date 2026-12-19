import type { LayoutTemplate } from "@fechadin/shared";

import styles from "../../../styles/MiniaturaLayout.module.css";

/** Folha em miniatura que lembra cada layout, com a cor da marca. */
export default function MiniaturaLayout({ layout, cor }: { layout: LayoutTemplate; cor: string }) {
    return (
        <span className={`${styles.folha} ${styles[layout]}`} style={{ "--cor-marca": cor }} aria-hidden="true">
            <span className={styles.topo} />
            <span className={styles.linha} />
            <span className={styles.item} />
            <span className={styles.item} />
            <span className={styles.item} />
            <span className={styles.total} />
        </span>
    );
}
