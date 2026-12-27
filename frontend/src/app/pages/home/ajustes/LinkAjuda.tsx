import { CircleQuestionMark } from "lucide-react";
import { Link } from "react-router";

import { useResumoAtendimentos } from "../../../queries/atendimento.queries";
import styles from "../../../styles/LinkAjuda.module.css";

/** Entrada da ajuda no celular; no computador ela fica no menu lateral. */
export default function LinkAjuda() {
    const { data: resumoAtendimentos } = useResumoAtendimentos();
    const temResposta = (resumoAtendimentos?.nao_lidos ?? 0) > 0;

    return (
        <Link to="/ajuda" className={styles.link}>
            <CircleQuestionMark size={22} aria-hidden="true" />
            Ajuda
            {temResposta ? <span className={styles.aviso} role="img" aria-label="Nova resposta do suporte" /> : null}
        </Link>
    );
}
