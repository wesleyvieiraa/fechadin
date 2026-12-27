import { Check, Copy } from "lucide-react";
import { useState } from "react";

import Aviso from "../../../../components/Aviso";
import Botao from "../../../../components/Botao";
import Carregando from "../../../../components/Carregando";
import { usePixFatura } from "../../../../queries/assinatura.queries";
import styles from "../../../../styles/ModalPagar.module.css";

/** QR Code e copia e cola; a confirmação chega pelo tempo real, que atualiza a fatura. */
export default function PagamentoPix({ faturaId }: { faturaId: string }) {
    const { data: pix, isError, isFetching, refetch } = usePixFatura(faturaId);
    const [copia, setCopia] = useState<"copiado" | "falhou" | null>(null);

    if (isError) {
        return (
            <>
                <Aviso variante="erro">O Pix não está disponível agora. Tente de novo ou pague com cartão.</Aviso>
                <Botao variante="secundario" carregando={isFetching} onClick={() => void refetch()}>
                    Tentar de novo
                </Botao>
            </>
        );
    }

    if (!pix) {
        return <Carregando />;
    }

    const copiar = async () => {
        try {
            await navigator.clipboard.writeText(pix.codigo);
            setCopia("copiado");
        } catch {
            setCopia("falhou");
        }
    };

    return (
        <div className={`${styles.pix} ds-entrada`}>
            <img className={styles.qrCode} src={pix.imagem} alt="QR Code do Pix" width={220} height={220} />
            <p>Aponte a câmera do app do seu banco ou copie o código.</p>
            <code className={styles.codigo}>{pix.codigo}</code>
            <Botao className={styles.copiar} onClick={() => void copiar()}>
                {copia === "copiado" ? <Check size={20} aria-hidden="true" /> : <Copy size={20} aria-hidden="true" />}
                {copia === "copiado" ? "Código copiado" : "Copiar código Pix"}
            </Botao>
            {copia === "falhou" ? (
                <Aviso variante="erro">Não foi possível copiar. Selecione o código acima.</Aviso>
            ) : null}
            <p className={styles.espera} role="status">
                Esperando o pagamento. Esta tela avisa quando ele cair.
            </p>
        </div>
    );
}
