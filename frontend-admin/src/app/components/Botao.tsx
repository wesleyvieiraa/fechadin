import type { ButtonHTMLAttributes } from "react";

import styles from "../styles/Botao.module.css";

type PropsBotao = ButtonHTMLAttributes<HTMLButtonElement> & {
    variante?: "principal" | "dinheiro" | "secundario" | "perigo" | "texto";
    carregando?: boolean;
};

export default function Botao({
    variante = "principal",
    carregando = false,
    type = "button",
    disabled,
    className = "",
    children,
    ...propriedades
}: PropsBotao) {
    return (
        <button
            {...propriedades}
            type={type}
            className={`${styles.botao} ${styles[variante]} ${className}`}
            disabled={disabled || carregando}
            aria-busy={carregando}
        >
            {carregando ? <span className={styles.giro} aria-hidden="true" /> : null}
            {children}
        </button>
    );
}
