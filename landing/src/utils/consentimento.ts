const CHAVE_CONSENTIMENTO = "fechadin-cookies";
/** Mudou a lista de ferramentas ou de finalidades: aumente para perguntar de novo. */
const VERSAO_CONSENTIMENTO = 1;
/** A escolha vale por 6 meses; depois o aviso volta. */
const VALIDADE_MS = 182 * 24 * 60 * 60 * 1000;

export const EVENTO_CONSENTIMENTO = "fechadin:consentimento";
export const EVENTO_ABRIR_PREFERENCIAS = "fechadin:preferencias-cookies";

export type EscolhaCookies = { analise: boolean; anuncios: boolean };

type ConsentimentoGuardado = EscolhaCookies & { versao: number; salvo_em: number };

/** `null` enquanto a pessoa não escolheu (ou a escolha venceu). */
export const lerConsentimento = (): EscolhaCookies | null => {
    try {
        const guardado = JSON.parse(
            localStorage.getItem(CHAVE_CONSENTIMENTO) ?? "null",
        ) as ConsentimentoGuardado | null;

        if (!guardado || guardado.versao !== VERSAO_CONSENTIMENTO || Date.now() - guardado.salvo_em > VALIDADE_MS) {
            return null;
        }

        return { analise: guardado.analise, anuncios: guardado.anuncios };
    } catch {
        return null;
    }
};

/** Guarda a escolha e avisa a página, que liga ou desliga as ferramentas. */
export const salvarConsentimento = (escolha: EscolhaCookies) => {
    const guardado: ConsentimentoGuardado = { ...escolha, versao: VERSAO_CONSENTIMENTO, salvo_em: Date.now() };

    try {
        localStorage.setItem(CHAVE_CONSENTIMENTO, JSON.stringify(guardado));
    } catch {
        // Sem armazenamento a escolha vale só para esta página.
    }

    window.dispatchEvent(new CustomEvent<EscolhaCookies>(EVENTO_CONSENTIMENTO, { detail: escolha }));
};

export const abrirPreferenciasCookies = () => {
    window.dispatchEvent(new Event(EVENTO_ABRIR_PREFERENCIAS));
};
