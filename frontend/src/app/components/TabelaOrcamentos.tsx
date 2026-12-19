import type { ResumoOrcamento } from "@fechadin/shared";

import styles from "../styles/TabelaOrcamentos.module.css";
import CartaoOrcamento from "./CartaoOrcamento";

type PropsTabelaOrcamentos = {
    orcamentos: ResumoOrcamento[];
    /** Esconde o nome do cliente, quando a tela já é dele. */
    semCliente?: boolean;
};

/** Orçamentos em cartões no celular e em linhas pautadas no computador. */
export default function TabelaOrcamentos({ orcamentos, semCliente = false }: PropsTabelaOrcamentos) {
    return (
        <div className={styles.tabela}>
            <div className={styles.titulos} aria-hidden="true">
                <span>Nº</span>
                <span>{semCliente ? "Serviço" : "Serviço e cliente"}</span>
                <span>Status</span>
                <span>Criado</span>
                <span>Valor</span>
            </div>

            <ul className={styles.linhas}>
                {orcamentos.map((orcamento, i) => (
                    <li key={orcamento.id} className="ds-entrada" style={{ "--ordem": i }}>
                        <CartaoOrcamento orcamento={orcamento} semCliente={semCliente} />
                    </li>
                ))}
            </ul>
        </div>
    );
}
