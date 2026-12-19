import type { ReactNode } from "react";

import BotaoTema from "../../components/BotaoTema";
import Logotipo from "../../components/Logotipo";
import styles from "../../styles/PaginaAcesso.module.css";

/** Moldura das telas sem sessão: marca e chamada em cima (ou ao lado, no desktop) e o formulário na folha. */
export default function PaginaAcesso({ children }: { children: ReactNode }) {
    return (
        <div className={styles.pagina}>
            <header className={styles.chamada}>
                <div className={styles.topo}>
                    <Logotipo />
                    <BotaoTema />
                </div>
                <p className={styles.frase}>Orçamento pronto em um minuto. Dinheiro no bolso mais cedo.</p>
            </header>

            <main className={styles.folha}>
                <div className={styles.conteudo}>{children}</div>
            </main>
        </div>
    );
}
