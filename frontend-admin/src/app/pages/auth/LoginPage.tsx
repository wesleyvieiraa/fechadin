import { NOME_PRODUTO } from "@fechadin/shared";
import { useState } from "react";

import Logotipo from "../../components/Logotipo";
import styles from "../../styles/LoginPage.module.css";
import FormularioCodigo2fa from "./FormularioCodigo2fa";
import FormularioSenha from "./FormularioSenha";

export default function LoginPage() {
    const [senhaConferida, setSenhaConferida] = useState(false);

    return (
        <div className={styles.pagina}>
            <aside className={styles.lateral}>
                <div className={styles.marca}>
                    <Logotipo invertido />
                    <span className={styles.selo}>Admin</span>
                </div>

                <div className={styles.chamada}>
                    <p className={styles.tituloChamada}>Painel administrativo</p>
                    <p>Clientes, planos, cobranças, custo de IA e saúde do sistema.</p>
                </div>

                <span className={styles.rodape}>
                    &copy; {new Date().getFullYear()} {NOME_PRODUTO}
                </span>
            </aside>

            <main className={styles.conteudo}>
                {senhaConferida ? (
                    <FormularioCodigo2fa aoVoltar={() => setSenhaConferida(false)} />
                ) : (
                    <FormularioSenha aoPedirCodigo={() => setSenhaConferida(true)} />
                )}
            </main>
        </div>
    );
}
