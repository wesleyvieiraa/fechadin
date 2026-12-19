import styles from "../../../../styles/BarraUso.module.css";

const PROPORCAO_ALERTA = 0.8;

type PropsBarraUso = { rotulo: string; usado: number; limite: number };

export default function BarraUso({ rotulo, usado, limite }: PropsBarraUso) {
    const proporcao = Math.min(1, usado / limite);

    return (
        <div className={styles.uso}>
            <div className={styles.numeros}>
                <span>{rotulo}</span>
                <strong>
                    {usado} de {limite}
                </strong>
            </div>
            <div
                className={styles.trilho}
                role="progressbar"
                aria-label={rotulo}
                aria-valuemin={0}
                aria-valuemax={limite}
                aria-valuenow={Math.min(usado, limite)}
            >
                <span
                    className={proporcao >= PROPORCAO_ALERTA ? styles.quaseCheio : undefined}
                    style={{ width: `${proporcao * 100}%` }}
                />
            </div>
        </div>
    );
}
