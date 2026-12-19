import Link from "next/link";

import { montarCaminhoRamo, RAMOS } from "../../conteudo/ramos";
import styles from "./Inicio.module.css";

/** Atalhos para as páginas de cada ramo. */
export default function Ramos() {
    return (
        <section className={styles.secao}>
            <div className={styles.cabecalhoSecao}>
                <h2>Feito para quem orça serviço</h2>
                <p>Veja como fica o orçamento do seu ramo, com os itens que o seu cliente espera ver.</p>
            </div>

            <ul className={styles.ramos}>
                {RAMOS.map((conteudo) => (
                    <li key={conteudo.endereco}>
                        <Link href={montarCaminhoRamo(conteudo)}>{conteudo.nome}</Link>
                    </li>
                ))}
                <li>
                    <Link href="/gerador-de-orcamento/" className={styles.ramoGerador}>
                        Outro ramo? Teste o gerador grátis
                    </Link>
                </li>
            </ul>
        </section>
    );
}
