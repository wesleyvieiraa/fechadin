import styles from "../styles/Carimbo.module.css";

type PropsCarimbo = {
    rotulo: string;
    variante?: "neutro" | "marca" | "sucesso" | "alerta" | "erro";
};

/** Etiqueta de status. O texto é obrigatório: a cor sozinha não comunica o estado. */
export default function Carimbo({ rotulo, variante = "neutro" }: PropsCarimbo) {
    return <span className={`${styles.carimbo} ${styles[variante]}`}>{rotulo}</span>;
}
