/** Evento do Chromium que abre o diálogo de instalação; ainda não está nos tipos do TypeScript. */
type EventoInstalacao = Event & {
    prompt: () => Promise<unknown>;
};

/** `navegador`: abre o diálogo de instalação; `ios` e `safari_mac`: só pelo menu do próprio navegador. */
export type FormaInstalacao = "navegador" | "ios" | "safari_mac";

let eventoInstalacao: EventoInstalacao | null = null;
let instalado = false;
const ouvintes = new Set<() => void>();

const avisarOuvintes = () => ouvintes.forEach((avisar) => avisar());

/** Guarda o convite do navegador. Roda antes do React, porque o evento pode chegar antes da primeira tela. */
export const iniciar = () => {
    window.addEventListener("beforeinstallprompt", (evento) => {
        evento.preventDefault();
        eventoInstalacao = evento as EventoInstalacao;
        instalado = false;
        avisarOuvintes();
    });

    window.addEventListener("appinstalled", () => {
        eventoInstalacao = null;
        instalado = true;
        avisarOuvintes();
    });
};

/** Navegadores que instalam, mas sem oferecer o diálogo à página. O iPad se apresenta como Mac com tela de toque. */
export const identificarFormaManual = (agente: string, pontosToque: number): FormaInstalacao | null => {
    const ehMac = agente.includes("Macintosh");

    if (/iPhone|iPad|iPod/.test(agente) || (ehMac && pontosToque > 1)) {
        return "ios";
    }

    return ehMac && /Version\/[\d.]+ Safari\//.test(agente) ? "safari_mac" : null;
};

const abertoComoAplicativo = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** `null` quando já está instalado ou o navegador não instala. */
export const lerForma = (): FormaInstalacao | null => {
    if (instalado || abertoComoAplicativo()) {
        return null;
    }

    return eventoInstalacao ? "navegador" : identificarFormaManual(navigator.userAgent, navigator.maxTouchPoints);
};

/** Abre o diálogo do navegador. O evento só serve uma vez; recusado, o navegador manda outro quando puder. */
export const abrirDialogo = async () => {
    const evento = eventoInstalacao;

    eventoInstalacao = null;
    avisarOuvintes();

    await evento?.prompt();
};

/** Avisa quando a forma de instalar muda; devolve a função que cancela. */
export const acompanhar = (aoMudar: () => void) => {
    ouvintes.add(aoMudar);

    return () => {
        ouvintes.delete(aoMudar);
    };
};
