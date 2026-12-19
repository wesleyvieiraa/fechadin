import type { Duvida } from "../../conteudo/ramos";
import styles from "./ListaDuvidas.module.css";

type PropsListaDuvidas = {
    titulo?: string;
    duvidas: Duvida[];
};

/** Perguntas abertas uma a uma; o mesmo texto vai para o `FAQPage` da página. */
export default function ListaDuvidas({ titulo = "Dúvidas comuns", duvidas }: PropsListaDuvidas) {
    return (
        <section id="duvidas" className={styles.secao}>
            <h2>{titulo}</h2>

            <div className={styles.duvidas}>
                {duvidas.map(({ pergunta, resposta }) => (
                    <details key={pergunta}>
                        <summary>{pergunta}</summary>
                        <p>{resposta}</p>
                    </details>
                ))}
            </div>
        </section>
    );
}
