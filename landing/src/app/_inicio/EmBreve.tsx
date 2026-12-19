import { type ChaveFuncionalidade, FUNCIONALIDADES_EM_BREVE } from "@fechadin/shared";

import styles from "./Inicio.module.css";

/** Selo ao lado do título de um módulo que ainda não está no ar; some sozinho quando ele é lançado. */
export default function EmBreve({ funcionalidade }: { funcionalidade: ChaveFuncionalidade }) {
    return FUNCIONALIDADES_EM_BREVE.includes(funcionalidade) ? <span className={styles.emBreve}>Em breve</span> : null;
}
