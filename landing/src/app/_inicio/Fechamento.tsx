import { ChaveFuncionalidade } from "@fechadin/shared";

import EmBreve from "./EmBreve";
import styles from "./Inicio.module.css";

/** Da aprovação ao próximo orçamento: o que acontece depois que o link é enviado. */
export default function Fechamento() {
    return (
        <section className={styles.secao}>
            <div className={styles.cabecalhoSecao}>
                <h2>Seu cliente aprova e paga. Você recebe.</h2>
                <p>O orçamento não para no PDF. O link leva seu cliente até o sim.</p>
            </div>

            <div className={styles.beneficios}>
                <article className={styles.beneficioPrincipal}>
                    <h3>Aprovação com um toque</h3>
                    <p>
                        Seu cliente abre o link no celular, confere os itens e aprova ali mesmo, sem criar conta. Se
                        quiser mudar algo, ele pede pelo link e você recebe o aviso.
                    </p>
                </article>

                <article className={styles.beneficioPrincipal}>
                    <h3>
                        Pagamento direto para você <EmBreve funcionalidade={ChaveFuncionalidade.LINK_PAGAMENTO} />
                    </h3>
                    <p>
                        Aprovou, pagou: Pix ou cartão no mesmo link. O dinheiro vai para a sua conta, sem passar pelo
                        FechaDin, e você recebe o aviso.
                    </p>
                </article>

                <article>
                    <h3>
                        Cada orçamento acelera o próximo <EmBreve funcionalidade={ChaveFuncionalidade.CATALOGO_IA} />
                    </h3>
                    <p>
                        O sistema aprende com o que você envia: seus preços, seus itens, seu jeito de descrever. Quanto
                        mais você usa, menos precisa digitar.
                    </p>
                </article>

                <article>
                    <h3>
                        Follow-up sem esquecer ninguém <EmBreve funcionalidade={ChaveFuncionalidade.FOLLOW_UP} />
                    </h3>
                    <p>
                        O cliente abriu e não respondeu? O FechaDin lembra você, com a mensagem pronta para encaminhar.
                        Você escolhe quando e para quem.
                    </p>
                </article>
            </div>
        </section>
    );
}
