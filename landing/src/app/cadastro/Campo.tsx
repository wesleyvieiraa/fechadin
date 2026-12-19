import { type ReactNode, useId } from "react";

import styles from "./Cadastro.module.css";

type PropsCampo = {
    rotulo: string;
    textoApoio?: string;
    mensagemErro?: string;
    /** Recebe os atributos que ligam o controle ao rótulo e ao erro. */
    children: (atributos: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined }) => ReactNode;
};

export default function Campo({ rotulo, textoApoio, mensagemErro, children }: PropsCampo) {
    const idCampo = useId();
    const idApoio = useId();
    const apoio = mensagemErro ?? textoApoio;

    return (
        <div className={styles.campo}>
            <label htmlFor={idCampo}>{rotulo}</label>
            {children({
                id: idCampo,
                "aria-invalid": Boolean(mensagemErro),
                "aria-describedby": apoio ? idApoio : undefined,
            })}
            {apoio ? (
                <span id={idApoio} className={mensagemErro ? styles.erro : styles.apoio}>
                    {apoio}
                </span>
            ) : null}
        </div>
    );
}
