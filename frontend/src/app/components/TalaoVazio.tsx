import { Plus } from "lucide-react";

import styles from "../styles/TalaoVazio.module.css";
import LinkBotao from "./LinkBotao";

/** Estado sem nenhum orçamento: a folha se desenha e recebe o número. */
export default function TalaoVazio() {
    return (
        <section className={styles.vazio}>
            <svg width="120" height="130" viewBox="0 0 120 130" aria-hidden="true">
                <rect className={styles.folha} x="14" y="10" width="92" height="112" rx="10" />
                <path className={styles.picote} d="M14 32h92" />
                <text className={styles.numero} x="98" y="26" textAnchor="end">
                    Nº 0001
                </text>
                {["M28 52h64", "M28 68h64", "M28 84h64", "M28 100h40"].map((traco, i) => (
                    <path key={traco} className={styles.linha} style={{ "--ordem": i }} d={traco} pathLength={1} />
                ))}
            </svg>

            <h2>Seu talão está em branco</h2>
            <p>Preencha o serviço e o preço. O PDF sai na hora, com a sua marca.</p>
            <LinkBotao para="/orcamentos/novo">
                <Plus size={20} aria-hidden="true" />
                Criar orçamento
            </LinkBotao>
        </section>
    );
}
