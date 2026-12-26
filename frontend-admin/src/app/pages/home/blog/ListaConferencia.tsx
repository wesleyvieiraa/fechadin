import { ClipboardCheck } from "lucide-react";

import styles from "../../../styles/Blog.module.css";

type PropsListaConferencia = {
    afirmacoes: string[];
    /** Os pontos já estão no site, e não em um texto novo da IA. */
    noAr?: boolean;
};

/** Preços, normas e regras que alguém precisa conferir; vazia, não aparece. */
export default function ListaConferencia({ afirmacoes, noAr = false }: PropsListaConferencia) {
    if (afirmacoes.length === 0) {
        return null;
    }

    return (
        <section className={styles.conferencia}>
            <h3>
                <ClipboardCheck size={20} aria-hidden="true" />
                {noAr ? "Veja se ainda vale" : "Confira antes de publicar"}
            </h3>
            <p>
                {noAr
                    ? "Estes pontos estão no site e podem ter mudado. A IA não consulta a internet."
                    : "A IA escreveu isto de memória, sem consultar a internet."}
            </p>
            <ul>
                {afirmacoes.map((afirmacao) => (
                    <li key={afirmacao}>{afirmacao}</li>
                ))}
            </ul>
        </section>
    );
}
