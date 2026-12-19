import Cabecalho from "./Cabecalho";
import styles from "./DocumentoEmRevisao.module.css";

/** Página provisória dos documentos legais, até o texto revisado entrar. */
export default function DocumentoEmRevisao({ titulo }: { titulo: string }) {
    return (
        <>
            <Cabecalho />
            <main className={styles.documento}>
                <h1>{titulo}</h1>
                <p>Este documento está em revisão e será publicado aqui antes do lançamento.</p>
            </main>
        </>
    );
}
