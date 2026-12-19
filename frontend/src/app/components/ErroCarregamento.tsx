import { RotateCw, TriangleAlert } from "lucide-react";

import styles from "../styles/ErroCarregamento.module.css";
import Botao from "./Botao";

type PropsErroCarregamento = {
    titulo?: string;
    mensagem?: string;
    aoTentarNovamente: () => void;
};

export default function ErroCarregamento({
    titulo = "Não foi possível carregar",
    mensagem = "Verifique a conexão e tente de novo.",
    aoTentarNovamente,
}: PropsErroCarregamento) {
    return (
        <div className={styles.espaco}>
            <div className={`${styles.cartao} ds-entrada`} role="alert">
                <TriangleAlert size={24} aria-hidden="true" />
                <div className={styles.texto}>
                    <strong>{titulo}</strong>
                    <p>{mensagem}</p>
                </div>
                <Botao className={styles.repetir} onClick={aoTentarNovamente}>
                    <RotateCw size={18} aria-hidden="true" />
                    Tentar novamente
                </Botao>
            </div>
        </div>
    );
}
