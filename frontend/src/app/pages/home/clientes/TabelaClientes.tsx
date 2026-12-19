import { aplicarMascaraTelefone, formatarCentavos, type ResumoCliente } from "@fechadin/shared";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

import styles from "../../../styles/TabelaClientes.module.css";
import { extrairIniciais } from "../../../utils/Utils";
import * as ClientesUtils from "./ClientesUtils";

const descreverAlteracoes = (total: number) => (total === 1 ? "Pediu alteração" : `${total} pedidos de alteração`);

/** Lista com o resumo em uma linha no celular e em colunas no computador. */
export default function TabelaClientes({ clientes }: { clientes: ResumoCliente[] }) {
    return (
        <div className={styles.tabela}>
            <div className={styles.titulos} aria-hidden="true">
                <span>Cliente</span>
                <span>Telefone</span>
                <span>Orçamentos</span>
                <span>Fechado</span>
            </div>

            <ul className={styles.linhas}>
                {clientes.map((cliente, i) => (
                    <li key={cliente.id} className="ds-entrada" style={{ "--ordem": i }}>
                        <Link to={`/clientes/${cliente.id}`} className={styles.linha}>
                            <span className={styles.iniciais} aria-hidden="true">
                                {extrairIniciais(cliente.nome)}
                            </span>
                            <span className={styles.texto}>
                                <strong>{cliente.nome}</strong>
                                {cliente.total_alteracoes > 0 ? (
                                    <span className={styles.alerta}>
                                        {descreverAlteracoes(cliente.total_alteracoes)}
                                    </span>
                                ) : (
                                    <span className={styles.resumo}>{ClientesUtils.descreverHistorico(cliente)}</span>
                                )}
                            </span>
                            <span className={styles.coluna}>
                                {cliente.telefone ? aplicarMascaraTelefone(cliente.telefone) : "-"}
                            </span>
                            <span className={styles.coluna}>{cliente.total_orcamentos}</span>
                            <span className={`${styles.coluna} ${cliente.fechado_centavos > 0 ? styles.fechado : ""}`}>
                                {cliente.fechado_centavos > 0 ? formatarCentavos(cliente.fechado_centavos) : "-"}
                            </span>
                            <ChevronRight className={styles.seta} size={20} aria-hidden="true" />
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
}
