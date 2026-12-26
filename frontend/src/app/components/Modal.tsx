import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";

import styles from "../styles/Modal.module.css";

type PropsModal = {
    titulo: string;
    rodape: ReactNode;
    /** Sem ele, o modal só sai pelos botões do rodapé: não tem o X e ignora Escape e o clique fora. */
    aoFechar?: () => void;
    children: ReactNode;
};

/**
 * Abre ao ser montado e fecha ao ser desmontado; Escape e o clique fora chamam `aoFechar`. O foco começa no
 * elemento com `data-foco-inicial` ou, sem ele, no primeiro que aceitar.
 */
export default function Modal({ titulo, rodape, aoFechar, children }: PropsModal) {
    const referencia = useRef<HTMLDialogElement>(null);
    const idTitulo = useId();

    useEffect(() => {
        const dialogo = referencia.current;

        dialogo?.showModal();
        dialogo?.querySelector<HTMLElement>("[data-foco-inicial]")?.focus();

        return () => dialogo?.close();
    }, []);

    return (
        <dialog
            ref={referencia}
            className={styles.modal}
            aria-labelledby={idTitulo}
            onCancel={(evento) => {
                evento.preventDefault();
                aoFechar?.();
            }}
            onClose={(evento) => {
                // O navegador ignora o `preventDefault` do `onCancel` quando o Escape se repete.
                if (!aoFechar && !evento.currentTarget.open) {
                    evento.currentTarget.showModal();
                }
            }}
            onMouseDown={(evento) => {
                if (evento.target === evento.currentTarget) {
                    aoFechar?.();
                }
            }}
        >
            <div className={styles.cabecalho}>
                <h2 id={idTitulo}>{titulo}</h2>
                {aoFechar ? (
                    <button type="button" className={styles.fechar} aria-label="Fechar" onClick={aoFechar}>
                        <X size={22} aria-hidden="true" />
                    </button>
                ) : null}
            </div>

            <div className={styles.corpo}>{children}</div>
            <div className={styles.rodape}>{rodape}</div>
        </dialog>
    );
}
