import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";

import styles from "../styles/LinkVoltar.module.css";

type PropsLinkVoltar = {
    para: string;
    rotulo?: string;
    className?: string;
};

/** Seta que leva à tela anterior. */
export default function LinkVoltar({ para, rotulo = "Voltar", className = "" }: PropsLinkVoltar) {
    return (
        <Link to={para} className={`${styles.voltar} ${className}`} aria-label={rotulo} title={rotulo}>
            <ArrowLeft size={24} aria-hidden="true" />
        </Link>
    );
}
