import { type EscolhaCookies, lerConsentimento } from "./consentimento";
import { GA4_ID, GOOGLE_ADS_ID, META_PIXEL_ID } from "./constantes";

type FuncaoGtag = (...argumentos: unknown[]) => void;
type FuncaoFbq = ((...argumentos: unknown[]) => void) & { callMethod?: unknown; queue?: unknown[] };

declare global {
    interface Window {
        dataLayer?: unknown[];
        gtag?: FuncaoGtag;
        fbq?: FuncaoFbq;
        _fbq?: FuncaoFbq;
    }
}

const ESTADO_NEGADO = "denied";
const ESTADO_CONCEDIDO = "granted";

const carregarScript = (endereco: string) => {
    if (document.querySelector(`script[src="${endereco}"]`)) {
        return;
    }

    const script = document.createElement("script");

    script.src = endereco;
    script.async = true;
    document.head.appendChild(script);
};

/**
 * Script do `<head>`: cria o `gtag` com tudo negado (Consent Mode v2) antes de qualquer outra coisa. Nenhuma
 * ferramenta é baixada aqui; isso só acontece em `aplicarConsentimento`.
 */
export const SCRIPT_CONSENTIMENTO_PADRAO = `window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag("consent","default",{ad_storage:"${ESTADO_NEGADO}",ad_user_data:"${ESTADO_NEGADO}",ad_personalization:"${ESTADO_NEGADO}",analytics_storage:"${ESTADO_NEGADO}",functionality_storage:"${ESTADO_CONCEDIDO}",security_storage:"${ESTADO_CONCEDIDO}",wait_for_update:500});gtag("set","ads_data_redaction",true);`;

const estado = (concedido: boolean) => (concedido ? ESTADO_CONCEDIDO : ESTADO_NEGADO);

let googleCarregado = false;
let metaCarregado = false;

const carregarGoogle = (escolha: EscolhaCookies) => {
    const ids = [escolha.analise ? GA4_ID : "", escolha.anuncios ? GOOGLE_ADS_ID : ""].filter(Boolean);

    if (ids.length === 0 || !window.gtag) {
        return;
    }

    if (!googleCarregado) {
        googleCarregado = true;
        window.gtag("js", new Date());
        carregarScript(`https://www.googletagmanager.com/gtag/js?id=${ids[0]}`);
    }

    for (const id of ids) {
        window.gtag("config", id);
    }
};

/** Código oficial do Pixel, reescrito sem as variáveis de uma letra. */
const carregarMeta = () => {
    if (metaCarregado || !META_PIXEL_ID) {
        return;
    }

    metaCarregado = true;

    const fbq: FuncaoFbq = (...argumentos: unknown[]) => {
        if (fbq.callMethod) {
            (fbq.callMethod as FuncaoFbq)(...argumentos);
        } else {
            fbq.queue!.push(argumentos);
        }
    };

    fbq.queue = [];
    Object.assign(fbq, { push: fbq, loaded: true, version: "2.0" });
    window.fbq = fbq;
    window._fbq = fbq;
    carregarScript("https://connect.facebook.net/en_US/fbevents.js");
    fbq("init", META_PIXEL_ID);
    fbq("track", "PageView");
};

/**
 * Atualiza o Consent Mode e baixa só as ferramentas permitidas. Retirar um consentimento já dado vale para os próximos
 * envios; o que já foi baixado só sai ao recarregar a página.
 */
export const aplicarConsentimento = (escolha: EscolhaCookies) => {
    window.gtag?.("consent", "update", {
        analytics_storage: estado(escolha.analise),
        ad_storage: estado(escolha.anuncios),
        ad_user_data: estado(escolha.anuncios),
        ad_personalization: estado(escolha.anuncios),
    });
    window.fbq?.("consent", escolha.anuncios ? "grant" : "revoke");

    carregarGoogle(escolha);

    if (escolha.anuncios) {
        carregarMeta();
    }
};

/** PageView do Pixel nas trocas de página feitas pelo roteador (o GA4 já mede sozinho pelo histórico). */
export const registrarVisualizacao = () => {
    if (lerConsentimento()?.anuncios) {
        window.fbq?.("track", "PageView");
    }
};

/** Cadastro concluído no navegador; o `eventoId` é o mesmo que o backend manda à Meta, que descarta a repetição. */
export const registrarCadastro = (eventoId: string) => {
    const consentimento = lerConsentimento();

    if (consentimento?.analise) {
        window.gtag?.("event", "sign_up", { method: "whatsapp" });
    }

    if (consentimento?.anuncios) {
        window.fbq?.("track", "CompleteRegistration", {}, { eventID: eventoId });
    }
};

/** Evento de uso do gerador grátis, só para análise. */
export const registrarEvento = (nome: string, parametros: Record<string, string | number> = {}) => {
    if (lerConsentimento()?.analise) {
        window.gtag?.("event", nome, parametros);
    }
};
