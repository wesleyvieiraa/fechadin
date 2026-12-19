import Link from "next/link";

import styles from "./Inicio.module.css";

const PASSOS = [
    {
        titulo: "Mande o pedido",
        texto: "Fale com o FechaDin no WhatsApp, do seu próprio número. Não tem aplicativo para instalar.",
    },
    {
        titulo: "Confira o resumo",
        texto: "Ele devolve itens, preços e total. Se faltar um valor, pergunta. Se mudar algo, é só responder.",
    },
    {
        titulo: "Envie e acompanhe",
        texto: "Você recebe o PDF com a sua marca e o link para o cliente. E fica sabendo quando ele abrir.",
    },
];

export default function ComoFunciona() {
    return (
        <section id="como-funciona" className={styles.faixaClara}>
            <div className={styles.secao}>
                <div className={styles.cabecalhoSecao}>
                    <h2>Pronto em menos de um minuto</h2>
                    <p>
                        <Link href="/como-funciona/" className={styles.maisDetalhes}>
                            Veja o passo a passo completo
                        </Link>
                    </p>
                </div>

                <ol className={styles.passos}>
                    {PASSOS.map(({ titulo, texto }) => (
                        <li key={titulo}>
                            <h3>{titulo}</h3>
                            <p>{texto}</p>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}
