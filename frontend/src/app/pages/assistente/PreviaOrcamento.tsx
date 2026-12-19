import { escolherCorTexto, formatarCentavos } from "@fechadin/shared";

import styles from "../../styles/PreviaOrcamento.module.css";
import { extrairIniciais } from "../../utils/Utils";

const TOTAL_EXEMPLO_CENTAVOS = 485_000;

type PropsPreviaOrcamento = {
    nome: string;
    cor: string;
    logoUrl: string | null;
};

/** Amostra do topo do orçamento com dados fictícios. */
export default function PreviaOrcamento({ nome, cor, logoUrl }: PropsPreviaOrcamento) {
    return (
        <section className={styles.previa}>
            <h2>Como fica para o seu cliente</h2>

            <div className={styles.folha}>
                <div className={styles.topo} style={{ backgroundColor: cor, color: escolherCorTexto(cor) }}>
                    <span className={styles.logo}>
                        {logoUrl ? <img src={logoUrl} alt="" /> : extrairIniciais(nome)}
                    </span>
                    <span className={styles.identificacao}>
                        <strong>{nome}</strong>
                        <span>Orçamento Nº 0123</span>
                    </span>
                </div>
                <div className={styles.total}>
                    <span>Total</span>
                    <strong>{formatarCentavos(TOTAL_EXEMPLO_CENTAVOS)}</strong>
                </div>
            </div>
        </section>
    );
}
