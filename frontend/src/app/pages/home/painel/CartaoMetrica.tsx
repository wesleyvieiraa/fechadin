import ValorVivo from "../../../components/ValorVivo";
import styles from "../../../styles/MetricasMes.module.css";

type PropsCartaoMetrica = {
    titulo: string;
    /** Sem ele, o cartão mostra a espera. */
    valor?: string;
    apoio?: string;
    /** Valor fechado: verde e, no celular, na linha inteira. */
    dinheiro?: boolean;
    /** Destaca o texto de apoio em verde. */
    subiu?: boolean;
};

export default function CartaoMetrica({ titulo, valor, apoio, dinheiro = false, subiu = false }: PropsCartaoMetrica) {
    return (
        <div className={`${styles.metrica} ${dinheiro ? styles.dinheiro : ""}`}>
            <h2>{titulo}</h2>
            {valor === undefined ? (
                <span className={styles.espera} />
            ) : (
                <>
                    <strong>
                        <ValorVivo valor={valor} />
                    </strong>
                    <span className={subiu ? styles.subiu : undefined}>{apoio}</span>
                </>
            )}
        </div>
    );
}
