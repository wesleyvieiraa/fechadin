import { CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import styles from "../styles/Aviso.module.css";

const ICONES = { sucesso: CircleCheck, alerta: TriangleAlert, erro: TriangleAlert, neutro: Info };

type PropsAviso = {
    variante?: keyof typeof ICONES;
    children: ReactNode;
};

export default function Aviso({ variante = "neutro", children }: PropsAviso) {
    const Icone = ICONES[variante];

    return (
        <div className={`${styles.aviso} ${styles[variante]}`} role={variante === "erro" ? "alert" : "status"}>
            <Icone size={20} aria-hidden="true" />
            <span>{children}</span>
        </div>
    );
}
