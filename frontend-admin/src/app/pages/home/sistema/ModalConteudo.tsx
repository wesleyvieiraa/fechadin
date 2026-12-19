import type { ReactNode } from "react";

import ListaDados from "../../../components/ListaDados";
import Modal from "../../../components/Modal";
import styles from "../../../styles/Sistema.module.css";
import * as SistemaUtils from "./SistemaUtils";

type PropsModalConteudo = {
    titulo: string;
    dados: { rotulo: string; valor: ReactNode }[];
    tituloConteudo: string;
    conteudo: unknown;
    aoFechar: () => void;
};

/** Detalhe de um job ou aviso: os campos principais e o JSON gravado. */
export default function ModalConteudo({ titulo, dados, tituloConteudo, conteudo, aoFechar }: PropsModalConteudo) {
    return (
        <Modal titulo={titulo} aoFechar={aoFechar}>
            <ListaDados dados={dados} />

            <h3 className={styles.tituloConteudo}>{tituloConteudo}</h3>
            <pre className={styles.json}>{SistemaUtils.formatarJson(conteudo)}</pre>
        </Modal>
    );
}
