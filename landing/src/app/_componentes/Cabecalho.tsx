import { NOME_PRODUTO, SIMBOLO_MARCA } from "@fechadin/shared";
import Link from "next/link";

import { URL_PLATAFORMA } from "../../utils/constantes";
import styles from "./Cabecalho.module.css";

const LINKS = [
    { rotulo: "Como funciona", caminho: "/como-funciona/" },
    { rotulo: "Preços", caminho: "/precos/" },
    { rotulo: "Gerador grátis", caminho: "/gerador-de-orcamento/" },
    { rotulo: "Blog", caminho: "/blog/" },
];

export default function Cabecalho() {
    return (
        <header className={styles.cabecalho}>
            <div className={styles.conteudo}>
                <Link href="/" className={styles.marca} aria-label={`${NOME_PRODUTO}, página inicial`}>
                    <svg width="34" height="34" viewBox="0 0 48 48" aria-hidden="true">
                        <path d={SIMBOLO_MARCA.folha} className={styles.folha} />
                        <path d={SIMBOLO_MARCA.picote} className={styles.picote} />
                        <path d={SIMBOLO_MARCA.visto} className={styles.visto} />
                    </svg>
                    {NOME_PRODUTO}
                </Link>

                <nav className={styles.navegacao} aria-label="Principal">
                    {LINKS.map(({ rotulo, caminho }) => (
                        <Link key={caminho} href={caminho} className={styles.ancora}>
                            {rotulo}
                        </Link>
                    ))}
                    <a href={`${URL_PLATAFORMA}/entrar`} className={styles.entrar}>
                        Entrar
                    </a>
                </nav>
            </div>
        </header>
    );
}
