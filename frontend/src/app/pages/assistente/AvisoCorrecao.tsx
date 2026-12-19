import { SpellCheck } from "lucide-react";

import styles from "../../styles/AvisoCorrecao.module.css";

/** Fica sempre montado para o leitor de tela anunciar o ajuste quando ele aparece. */
export default function AvisoCorrecao({ visivel, aoReverter }: { visivel: boolean; aoReverter: () => void }) {
    return (
        <div role="status">
            {visivel ? (
                <div className={styles.aviso}>
                    <SpellCheck size={18} aria-hidden="true" />
                    <span>Ajustamos a escrita do texto.</span>
                    <button type="button" onClick={aoReverter}>
                        Reverter
                    </button>
                </div>
            ) : null}
        </div>
    );
}
