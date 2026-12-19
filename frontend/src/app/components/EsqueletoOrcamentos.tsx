import styles from "../styles/EsqueletoOrcamentos.module.css";

type PropsEsqueletoOrcamentos = { linhas?: number; texto?: string };

/** Espera no formato de `TabelaOrcamentos`; serve a outras listas com outro `texto`. */
export default function EsqueletoOrcamentos({
    linhas = 5,
    texto = "Buscando seus orçamentos...",
}: PropsEsqueletoOrcamentos) {
    return (
        <div className={styles.esqueleto} role="status">
            <div className={styles.linhas} aria-hidden="true">
                {Array.from({ length: linhas }, (_, i) => (
                    <div key={i} className={styles.linha} style={{ "--ordem": i }}>
                        <span />
                        <span />
                        <span />
                    </div>
                ))}
            </div>
            <p>{texto}</p>
        </div>
    );
}
