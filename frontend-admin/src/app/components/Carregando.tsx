import styles from "../styles/Carregando.module.css";

export default function Carregando() {
    return (
        <div className={styles.carregando} role="status">
            <span className={styles.giro} aria-hidden="true" />
            Carregando...
        </div>
    );
}
