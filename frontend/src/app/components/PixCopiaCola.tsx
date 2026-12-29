import { Check, Copy } from "lucide-react";
import { type ReactNode, useState } from "react";

import styles from "../styles/ModalPagar.module.css";
import Aviso from "./Aviso";
import Botao from "./Botao";

type PropsPixCopiaCola = {
    codigo: string;
    imagem: string;
    /** O que acontece depois de pagar. */
    children: ReactNode;
};

/** QR Code, código para copiar e o texto de espera. */
export default function PixCopiaCola({ codigo, imagem, children }: PropsPixCopiaCola) {
    const [copia, setCopia] = useState<"copiado" | "falhou" | null>(null);

    const copiar = async () => {
        try {
            await navigator.clipboard.writeText(codigo);
            setCopia("copiado");
        } catch {
            setCopia("falhou");
        }
    };

    return (
        <div className={`${styles.pix} ds-entrada`}>
            <img className={styles.qrCode} src={imagem} alt="QR Code do Pix" width={220} height={220} />
            <p>Aponte a câmera do app do seu banco ou copie o código.</p>
            <code className={styles.codigo}>{codigo}</code>
            <Botao className={styles.copiar} onClick={() => void copiar()}>
                {copia === "copiado" ? <Check size={20} aria-hidden="true" /> : <Copy size={20} aria-hidden="true" />}
                {copia === "copiado" ? "Código copiado" : "Copiar código Pix"}
            </Botao>
            {copia === "falhou" ? (
                <Aviso variante="erro">Não foi possível copiar. Selecione o código acima.</Aviso>
            ) : null}
            <p className={styles.espera} role="status">
                {children}
            </p>
        </div>
    );
}
