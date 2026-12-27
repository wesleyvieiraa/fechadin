import Botao from "./Botao";
import Modal from "./Modal";
import styles from "../styles/ModalInstalar.module.css";
import type { FormaInstalacao } from "../utils/instalacao";

type FormaManual = Exclude<FormaInstalacao, "navegador">;

const PASSOS: Record<FormaManual, string[]> = {
    ios: [
        "Toque em Compartilhar, o quadrado com a seta para cima. Se ele não aparecer, abra o menu do navegador.",
        "Escolha Adicionar à Tela de Início.",
        "Toque em Adicionar.",
    ],
    safari_mac: ["Na barra de menus do Safari, abra Arquivo.", "Escolha Adicionar ao Dock.", "Clique em Adicionar."],
};

type PropsModalInstalar = {
    forma: FormaManual;
    aoFechar: () => void;
};

/** Passos para os navegadores em que a página não consegue abrir a instalação. */
export default function ModalInstalar({ forma, aoFechar }: PropsModalInstalar) {
    return (
        <Modal
            titulo="Instalar o FechaDin"
            aoFechar={aoFechar}
            rodape={
                <Botao data-foco-inicial onClick={aoFechar}>
                    Entendi
                </Botao>
            }
        >
            <ol className={styles.passos}>
                {PASSOS[forma].map((passo) => (
                    <li key={passo}>{passo}</li>
                ))}
            </ol>
        </Modal>
    );
}
