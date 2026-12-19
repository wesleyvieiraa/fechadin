import type { ButtonHTMLAttributes } from "react";

import styles from "../styles/BotaoIcone.module.css";

type PropsBotaoIcone = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> & {
    /** Nome acessível e dica exibida ao passar o mouse. */
    rotulo: string;
    variante?: "neutro" | "perigo";
};

export default function BotaoIcone({ rotulo, variante = "neutro", children, ...propriedades }: PropsBotaoIcone) {
    return (
        <button
            {...propriedades}
            type="button"
            className={`${styles.botao} ${styles[variante]}`}
            aria-label={rotulo}
            title={rotulo}
        >
            {children}
        </button>
    );
}
