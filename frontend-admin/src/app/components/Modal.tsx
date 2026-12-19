import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";

import styles from "../styles/Modal.module.css";
import BotaoIcone from "./BotaoIcone";

type PropsModal = {
    titulo: string;
    rodape?: ReactNode;
    aoFechar: () => void;
    children: ReactNode;
};

/** Abre ao ser montado e fecha ao ser desmontado; Escape e o clique fora chamam `aoFechar`. */
export default function Modal({ titulo, rodape, aoFechar, children }: PropsModal) {
    const referencia = useRef<HTMLDialogElement>(null);
    const idTitulo = useId();

    useEffect(() => {
        const dialogo = referencia.current;

        dialogo?.showModal();

        return () => dialogo?.close();
    }, []);

    return (
        <dialog
            ref={referencia}
            className={styles.modal}
            aria-labelledby={idTitulo}
            onCancel={(evento) => {
                evento.preventDefault();
                aoFechar();
            }}
            onMouseDown={(evento) => {
                if (evento.target === evento.currentTarget) {
                    aoFechar();
                }
            }}
        >
            <div className={styles.cabecalho}>
                <h2 id={idTitulo} className={styles.titulo}>
                    {titulo}
                </h2>
                <BotaoIcone rotulo="Fechar" onClick={aoFechar}>
                    <X size={20} aria-hidden="true" />
                </BotaoIcone>
            </div>

            <div className={styles.corpo}>{children}</div>

            {rodape ? <div className={styles.rodape}>{rodape}</div> : null}
        </dialog>
    );
}
