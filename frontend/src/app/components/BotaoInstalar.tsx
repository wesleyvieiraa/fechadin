import { Download } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

import styles from "../styles/BotaoInstalar.module.css";
import * as InstalacaoUtil from "../utils/instalacao";
import ModalInstalar from "./ModalInstalar";

/** Instala o PWA, com atalho na área de trabalho ou na tela de início; some quando não há o que instalar. */
export default function BotaoInstalar() {
    const forma = useSyncExternalStore(InstalacaoUtil.acompanhar, InstalacaoUtil.lerForma);
    const [mostrandoPassos, setMostrandoPassos] = useState(false);

    if (!forma) {
        return null;
    }

    const instalar = () => {
        if (forma === "navegador") {
            void InstalacaoUtil.abrirDialogo().catch(() => undefined);
        } else {
            setMostrandoPassos(true);
        }
    };

    return (
        <>
            <button type="button" className={styles.botao} title="Instalar aplicativo" onClick={instalar}>
                <Download size={22} aria-hidden="true" />
                <span className={styles.rotulo}>Instalar aplicativo</span>
            </button>
            {mostrandoPassos && forma !== "navegador" ? (
                <ModalInstalar forma={forma} aoFechar={() => setMostrandoPassos(false)} />
            ) : null}
        </>
    );
}
