import type { ReactNode } from "react";

import styles from "../styles/BarraAcoes.module.css";

/** Ação principal da tela: presa à base no celular, na sequência do conteúdo no computador. */
export default function BarraAcoes({ className = "", children }: { className?: string; children: ReactNode }) {
    return <div className={`${styles.barra} ${className}`}>{children}</div>;
}
