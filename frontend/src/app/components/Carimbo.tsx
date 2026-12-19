import styles from "../styles/Carimbo.module.css";
import type { VarianteCarimbo } from "../utils/Types";

type PropsCarimbo = {
    rotulo: string;
    variante: VarianteCarimbo;
};

/** Etiqueta de status. O texto é obrigatório: a cor sozinha não comunica o estado. */
export default function Carimbo({ rotulo, variante }: PropsCarimbo) {
    return <span className={`${styles.carimbo} ${styles[variante]}`}>{rotulo}</span>;
}
