import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

import styles from "../../../styles/SecaoAjustes.module.css";
import type { LinhaAjuste } from "./AjustesUtils";

type PropsSecaoAjustes = { titulo: string; linhas: LinhaAjuste[]; ordem: number };

/** Grupo de links para as telas dos ajustes. */
export default function SecaoAjustes({ titulo, linhas, ordem }: PropsSecaoAjustes) {
    return (
        <section className={`${styles.secao} ds-entrada`} style={{ "--ordem": ordem }}>
            <h2>{titulo}</h2>

            {linhas.map(({ para, rotulo, partes }) => (
                <Link key={para} to={para} className={styles.linha}>
                    <span className={styles.texto}>
                        <span>{rotulo}</span>
                        <strong>{partes.filter(Boolean).join(" · ")}</strong>
                    </span>
                    <ChevronRight className={styles.seta} size={20} aria-hidden="true" />
                </Link>
            ))}
        </section>
    );
}
