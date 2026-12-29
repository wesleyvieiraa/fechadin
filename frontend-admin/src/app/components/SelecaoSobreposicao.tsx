import type { ReactNode } from "react";

import styles from "../styles/SelecaoSobreposicao.module.css";

type PropsSelecaoSobreposicao = {
    rotulo: string;
    etiqueta?: ReactNode;
    /** De onde vem o valor quando nada é mudado, ex.: "Perfil". */
    origem: string;
    /** O que a origem dá. */
    padrao: boolean;
    /** `undefined` segue a origem. */
    valor: boolean | undefined;
    textoNegar: string;
    disabled?: boolean;
    aoMudar: (valor: boolean | undefined) => void;
};

/** Linha que segue a origem, libera ou nega um item; a que foi mudada fica destacada. */
export default function SelecaoSobreposicao({
    rotulo,
    etiqueta,
    origem,
    padrao,
    valor,
    textoNegar,
    disabled = false,
    aoMudar,
}: PropsSelecaoSobreposicao) {
    const mudar = (opcao: string) => aoMudar(opcao === "" ? undefined : opcao === "liberar");

    return (
        <label className={`${styles.linha} ${valor === undefined ? "" : styles.mudada}`}>
            <span className={styles.rotulo}>
                {rotulo}
                {etiqueta}
            </span>

            <select
                value={valor === undefined ? "" : valor ? "liberar" : "negar"}
                disabled={disabled}
                onChange={(evento) => mudar(evento.target.value)}
            >
                <option value="">
                    {origem} ({padrao ? "tem" : "não tem"})
                </option>
                <option value="liberar">Liberar</option>
                <option value="negar">{textoNegar}</option>
            </select>
        </label>
    );
}
