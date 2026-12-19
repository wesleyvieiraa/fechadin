/** Avisos do sistema operacional pelo navegador; só existem em contexto seguro (HTTPS ou localhost). */
export const suportaNotificacaoNavegador = () => "Notification" in window && window.isSecureContext;

export const lerPermissaoNotificacao = (): NotificationPermission | "indisponivel" => {
    return suportaNotificacaoNavegador() ? Notification.permission : "indisponivel";
};

export const pedirPermissaoNotificacao = async () => {
    if (!suportaNotificacaoNavegador()) {
        return "indisponivel" as const;
    }

    return Notification.requestPermission();
};

/** A aba está escondida ou a janela sem foco: quem está no admin não veria o aviso na tela. */
export const adminForaDeVista = () => document.visibilityState !== "visible" || !document.hasFocus();

type AvisoNavegador = {
    titulo: string;
    mensagem: string;
    /** Avisos com a mesma etiqueta se substituem. */
    etiqueta: string;
    aoClicar: () => void;
};

export const mostrarNotificacaoNavegador = ({ titulo, mensagem, etiqueta, aoClicar }: AvisoNavegador) => {
    if (lerPermissaoNotificacao() !== "granted") {
        return;
    }

    try {
        const notificacao = new Notification(titulo, { body: mensagem, tag: etiqueta, icon: "/favicon.svg" });

        notificacao.onclick = () => {
            window.focus();
            aoClicar();
            notificacao.close();
        };
    } catch {
        // Alguns navegadores só aceitam avisos por service worker; nesses casos fica só o sino.
    }
};
