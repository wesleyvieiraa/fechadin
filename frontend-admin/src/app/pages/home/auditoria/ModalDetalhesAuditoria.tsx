import type { Auditoria } from "@fechadin/shared";
import { ArrowRight } from "lucide-react";

import ListaDados from "../../../components/ListaDados";
import Modal from "../../../components/Modal";
import styles from "../../../styles/Auditoria.module.css";
import { formatarDataHora } from "../../../utils/Utils";
import * as AuditoriaUtils from "./AuditoriaUtils";

type PropsModalDetalhesAuditoria = {
    auditoria: Auditoria;
    aoFechar: () => void;
};

/** Quem fez, quando, de onde e o que mudou em cada campo. */
export default function ModalDetalhesAuditoria({ auditoria, aoFechar }: PropsModalDetalhesAuditoria) {
    const mudancas = AuditoriaUtils.listarMudancas(auditoria);

    return (
        <Modal
            titulo={`${AuditoriaUtils.ROTULOS_ACAO[auditoria.acao]} - ${AuditoriaUtils.ROTULOS_ENTIDADE[auditoria.entidade]}`}
            aoFechar={aoFechar}
        >
            <ListaDados
                dados={[
                    { rotulo: "Quando", valor: formatarDataHora(auditoria.criado_em) },
                    { rotulo: "Administrador", valor: auditoria.administrador_nome ?? "Conta excluída" },
                    { rotulo: "Registro", valor: AuditoriaUtils.descreverAlvo(auditoria) },
                    { rotulo: "IP", valor: auditoria.ip ?? "-" },
                ]}
            />

            <h3 className={styles.tituloMudancas}>O que mudou</h3>

            {mudancas.length > 0 ? (
                <ul className={styles.mudancas}>
                    {mudancas.map((mudanca) => (
                        <li key={mudanca.campo} className={styles.mudanca}>
                            <code className={styles.campo}>{mudanca.campo}</code>
                            <div className={styles.valores}>
                                <pre className={`${styles.valor} ${styles.valorAntes}`}>{mudanca.antes}</pre>
                                <ArrowRight className={styles.seta} size={16} aria-label="passou para" />
                                <pre className={`${styles.valor} ${styles.valorDepois}`}>{mudanca.depois}</pre>
                            </div>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className={styles.semMudancas}>Esta ação não altera campos registrados.</p>
            )}
        </Modal>
    );
}
