import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import styles from "../../../styles/Blog.module.css";

type PropsEstadoVazio = { icone: LucideIcon; titulo: string; texto: string; children?: ReactNode };

export default function EstadoVazio({ icone, titulo, texto, children }: PropsEstadoVazio) {
    const Icone = icone;

    return (
        <section className={styles.vazio}>
            <span className={styles.iconeVazio}>
                <Icone size={28} aria-hidden="true" />
            </span>
            <h2>{titulo}</h2>
            <p>{texto}</p>
            {children}
        </section>
    );
}
