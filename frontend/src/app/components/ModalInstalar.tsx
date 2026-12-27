import { Ellipsis, Share, SquarePlus } from "lucide-react";
import type { ReactNode } from "react";

import styles from "../styles/ModalInstalar.module.css";
import type { FormaInstalacao } from "../utils/instalacao";
import Botao from "./Botao";
import Modal from "./Modal";

type FormaManual = Exclude<FormaInstalacao, "navegador">;

type Passo = {
    titulo: string;
    dica?: ReactNode;
    /** Desenho do que a pessoa procura na tela; o texto do passo já diz o mesmo. */
    figura: ReactNode;
};

const FIGURA_ADICIONAR = (
    <span className={styles.confirmacao}>
        <img src="/apple-touch-icon-180x180.png" alt="" width={36} height={36} />
        <span className={styles.nomeAplicativo}>FechaDin</span>
        <span className={styles.adicionar}>Adicionar</span>
    </span>
);

const PASSOS: Record<FormaManual, Passo[]> = {
    ios: [
        {
            titulo: "Toque em Compartilhar",
            dica: (
                <>
                    Não achou? Toque antes nos três pontos
                    <Ellipsis className={styles.iconeTexto} size={18} aria-hidden="true" />
                    do navegador.
                </>
            ),
            figura: (
                <span className={styles.icone}>
                    <Share size={24} />
                </span>
            ),
        },
        {
            titulo: "Escolha Adicionar à Tela de Início",
            dica: "Se não aparecer, role a lista para baixo.",
            figura: (
                <span className={styles.opcao}>
                    Adicionar à Tela de Início
                    <SquarePlus size={22} />
                </span>
            ),
        },
        { titulo: "Toque em Adicionar", figura: FIGURA_ADICIONAR },
    ],
    safari_mac: [
        {
            titulo: "Abra o menu Arquivo",
            dica: "Fica na barra do Safari, no alto da tela.",
            figura: <span className={styles.opcao}>Arquivo</span>,
        },
        { titulo: "Escolha Adicionar ao Dock", figura: <span className={styles.opcao}>Adicionar ao Dock...</span> },
        { titulo: "Clique em Adicionar", figura: FIGURA_ADICIONAR },
    ],
};

type PropsModalInstalar = {
    forma: FormaManual;
    aoFechar: () => void;
};

/** Passos ilustrados para os navegadores em que a página não consegue abrir a instalação. */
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
                {PASSOS[forma].map(({ titulo, dica, figura }, posicao) => (
                    <li key={titulo} className={`${styles.passo} ds-entrada`} style={{ "--ordem": posicao + 1 }}>
                        <span className={styles.numero} aria-hidden="true">
                            {posicao + 1}
                        </span>
                        <div className={styles.conteudo}>
                            <strong>{titulo}</strong>
                            <div className={styles.figura} aria-hidden="true">
                                {figura}
                            </div>
                            {dica ? <p className={styles.dica}>{dica}</p> : null}
                        </div>
                    </li>
                ))}
            </ol>
        </Modal>
    );
}
