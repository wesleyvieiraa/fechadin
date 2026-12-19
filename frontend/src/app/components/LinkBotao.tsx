import type { ReactNode } from "react";
import { Link } from "react-router";

import styles from "../styles/Botao.module.css";

type PropsLinkBotao = {
    variante?: "principal" | "secundario" | "texto";
    className?: string;
    /** Roda junto com a navegação, sem impedi-la. */
    aoClicar?: () => void;
    children: ReactNode;
} & ({ para: string; urlExterna?: undefined } | { para?: undefined; urlExterna: string });

/** Link com a aparência de `Botao`: `para` navega na plataforma, `urlExterna` abre em outra aba. */
export default function LinkBotao({
    variante = "principal",
    className = "",
    aoClicar,
    para,
    urlExterna,
    children,
}: PropsLinkBotao) {
    const classes = `${styles.botao} ${styles[variante]} ${styles.link} ${className}`;

    return para === undefined ? (
        <a className={classes} href={urlExterna} target="_blank" rel="noreferrer" onClick={aoClicar}>
            {children}
        </a>
    ) : (
        <Link className={classes} to={para} onClick={aoClicar}>
            {children}
        </Link>
    );
}
