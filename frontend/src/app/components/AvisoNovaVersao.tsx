import { RefreshCw, X } from "lucide-react";
import { useRef, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";

import styles from "../styles/AvisoNovaVersao.module.css";
import { baixarVersaoMaisRecente } from "../utils/versao-nova";
import Botao from "./Botao";

const INTERVALO_VERIFICACAO_MS = 60 * 60 * 1000;

/**
 * Registra o service worker e avisa quando há uma versão nova esperando.
 * "Atualizar" ativa a versão mais recente publicada e recarrega a página; fechar adia até a próxima abertura.
 */
export default function AvisoNovaVersao() {
    const [atualizando, setAtualizando] = useState(false);
    const registroAtual = useRef<ServiceWorkerRegistration | null>(null);

    const {
        needRefresh: [temNovaVersao, setTemNovaVersao],
        updateServiceWorker,
    } = useRegisterSW({
        onRegisteredSW: (_urlServiceWorker, registro) => {
            if (!registro) {
                return;
            }

            registroAtual.current = registro;

            // A aplicação fica aberta por horas; sem isso a versão nova só é vista ao recarregar.
            setInterval(() => {
                registro.update().catch(() => undefined);
            }, INTERVALO_VERIFICACAO_MS);
        },
    });

    if (!temNovaVersao) {
        return null;
    }

    const atualizar = async () => {
        setAtualizando(true);

        // A versão que espera pode já não ser a última; ativá-la faria o aviso voltar logo depois de recarregar.
        if (registroAtual.current) {
            await baixarVersaoMaisRecente(registroAtual.current);
        }

        await updateServiceWorker(true);
    };

    return (
        <div className={styles.aviso} role="status">
            <span className={styles.icone} aria-hidden="true">
                <RefreshCw size={20} />
            </span>
            <div className={styles.texto}>
                <strong>Versão nova do FechaDin</strong>
                <span>Atualize quando terminar o que está fazendo.</span>
            </div>
            <Botao className={styles.atualizar} carregando={atualizando} onClick={atualizar}>
                Atualizar
            </Botao>
            <button
                type="button"
                className={styles.fechar}
                aria-label="Agora não"
                onClick={() => setTemNovaVersao(false)}
            >
                <X size={20} aria-hidden="true" />
            </button>
        </div>
    );
}
