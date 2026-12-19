import type { LucideIcon } from "lucide-react";

import styles from "../styles/CartaoIndicador.module.css";

type PropsCartaoIndicador = {
    rotulo: string;
    /** Valor já formatado; sem valor, exibe "-". */
    valor?: string;
    detalhe?: string;
    icone: LucideIcon;
    /** Pinta o valor de verde; use só para dinheiro recebido. */
    dinheiro?: boolean;
};

export default function CartaoIndicador({
    rotulo,
    valor = "-",
    detalhe,
    icone,
    dinheiro = false,
}: PropsCartaoIndicador) {
    const Icone = icone;

    return (
        <div className={styles.cartao}>
            <div className={styles.topo}>
                <span className={styles.rotulo}>{rotulo}</span>
                <span className={styles.icone}>
                    <Icone size={20} aria-hidden="true" />
                </span>
            </div>

            <span className={`${styles.valor} ${dinheiro ? styles.dinheiro : ""}`}>{valor}</span>

            {detalhe ? <span className={styles.detalhe}>{detalhe}</span> : null}
        </div>
    );
}
