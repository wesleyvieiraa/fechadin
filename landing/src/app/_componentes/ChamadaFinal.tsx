import Link from "next/link";

import estilosChamada from "./Chamada.module.css";
import styles from "./Pagina.module.css";

type PropsChamadaFinal = {
    titulo?: string;
    texto?: string;
};

export default function ChamadaFinal({
    titulo = "Orçou, FechaDin.",
    texto = "Crie a conta grátis e mande o primeiro pedido hoje. Sem cartão de crédito.",
}: PropsChamadaFinal) {
    return (
        <section className={styles.final}>
            <h2>{titulo}</h2>
            <p>{texto}</p>
            <Link href="/cadastro/" className={estilosChamada.chamada}>
                Começar grátis
            </Link>
        </section>
    );
}
