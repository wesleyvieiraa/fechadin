import type { ReactNode } from "react";

import styles from "../styles/Cartao.module.css";

type PropsCartao = {
    titulo?: string;
    subtitulo?: string;
    acoes?: ReactNode;
    /** Remove o espaçamento interno, para a tabela ocupar o cartão de ponta a ponta. */
    semEspaco?: boolean;
    children: ReactNode;
};

export default function Cartao({ titulo, subtitulo, acoes, semEspaco = false, children }: PropsCartao) {
    return (
        <section className={styles.cartao}>
            {titulo || acoes ? (
                <div className={styles.cabecalho}>
                    <div>
                        {titulo ? <h2 className={styles.titulo}>{titulo}</h2> : null}
                        {subtitulo ? <p className={styles.subtitulo}>{subtitulo}</p> : null}
                    </div>

                    {acoes ? <div className={styles.acoes}>{acoes}</div> : null}
                </div>
            ) : null}

            <div className={semEspaco ? undefined : styles.corpo}>{children}</div>
        </section>
    );
}
