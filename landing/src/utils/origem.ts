import { type AtribuicaoCadastro, CAMPOS_UTM, type OrigemCadastro } from "@fechadin/shared";

import { lerConsentimento } from "./consentimento";

const CHAVE_ORIGEM = "fechadin-origem";
const CHAVE_CLIQUES = "fechadin-cliques";
const CAMPOS_CLIQUE_GOOGLE = ["gclid", "gbraid", "wbraid"] as const;
const TAMANHO_CLIQUE = 500;
const CHAVE_CUPOM = "fechadin-cupom";
const TAMANHO_MAXIMO = 200;
const TAMANHO_CUPOM = 100;

/** Guarda o `?cupom=` do link até a aba fechar, para ir junto no cadastro. */
const guardarCupom = (cupom: string | null) => {
    if (!cupom) {
        return;
    }

    try {
        sessionStorage.setItem(CHAVE_CUPOM, cupom.slice(0, TAMANHO_CUPOM));
    } catch {
        // Sem armazenamento disponível o cadastro segue sem o cupom.
    }
};

type CliquesGuardados = Partial<Pick<AtribuicaoCadastro, "gclid" | "gbraid" | "wbraid" | "fbc">>;

/**
 * Guarda os identificadores de clique dos anúncios até a aba fechar. Eles só saem do navegador no cadastro e com o
 * consentimento de anúncios (`lerAtribuicao`).
 */
const guardarCliques = (parametros: URLSearchParams) => {
    const cliques: CliquesGuardados = {};

    for (const campo of CAMPOS_CLIQUE_GOOGLE) {
        const valor = parametros.get(campo);

        if (valor) {
            cliques[campo] = valor.slice(0, TAMANHO_CLIQUE);
        }
    }

    const fbclid = parametros.get("fbclid");

    if (fbclid) {
        cliques.fbc = `fb.1.${Date.now()}.${fbclid}`.slice(0, TAMANHO_CLIQUE);
    }

    if (Object.keys(cliques).length === 0) {
        return;
    }

    try {
        sessionStorage.setItem(CHAVE_CLIQUES, JSON.stringify(cliques));
    } catch {
        // Sem armazenamento disponível o cadastro segue sem a atribuição.
    }
};

const lerCookie = (nome: string): string | undefined => {
    const prefixo = `${nome}=`;
    const cookie = document.cookie.split("; ").find((parte) => parte.startsWith(prefixo));

    return cookie ? decodeURIComponent(cookie.slice(prefixo.length)).slice(0, TAMANHO_CLIQUE) : undefined;
};

const lerCliques = (): CliquesGuardados => {
    try {
        return JSON.parse(sessionStorage.getItem(CHAVE_CLIQUES) ?? "{}") as CliquesGuardados;
    } catch {
        return {};
    }
};

/** UUID v4; `crypto.randomUUID` não existe fora de HTTPS e localhost (ex.: teste pelo IP da rede local). */
const gerarUuid = (): string => {
    if (typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }

    const bytes = crypto.getRandomValues(new Uint8Array(16));

    bytes[6] = (bytes[6]! & 0x0f) | 0x40;
    bytes[8] = (bytes[8]! & 0x3f) | 0x80;

    const hexadecimal = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

    return [0, 8, 12, 16, 20]
        .map((inicio, indice, inicios) => hexadecimal.slice(inicio, inicios[indice + 1]))
        .join("-");
};

/** Atribuição do cadastro; sem o consentimento de anúncios vai só o aviso de que ele não foi dado. */
export const lerAtribuicao = (): AtribuicaoCadastro => {
    const eventoId = gerarUuid();

    if (!lerConsentimento()?.anuncios) {
        return { consentimento_anuncios: false, evento_id: eventoId };
    }

    const cliques = lerCliques();

    return {
        ...cliques,
        consentimento_anuncios: true,
        evento_id: eventoId,
        fbc: lerCookie("_fbc") ?? cliques.fbc,
        fbp: lerCookie("_fbp"),
    };
};

/** Guarda os parâmetros UTM da URL até a aba fechar; uma visita sem UTM não apaga os anteriores. */
export const guardarOrigem = () => {
    const parametros = new URLSearchParams(window.location.search);

    guardarCupom(parametros.get("cupom"));
    guardarCliques(parametros);
    const origem: OrigemCadastro = {};

    for (const campo of CAMPOS_UTM) {
        const valor = parametros.get(campo);

        if (valor) {
            origem[campo] = valor.slice(0, TAMANHO_MAXIMO);
        }
    }

    if (Object.keys(origem).length === 0) {
        return;
    }

    try {
        sessionStorage.setItem(CHAVE_ORIGEM, JSON.stringify(origem));
    } catch {
        // Sem armazenamento disponível o cadastro segue sem a origem.
    }
};

export const lerOrigem = (): OrigemCadastro => {
    try {
        return JSON.parse(sessionStorage.getItem(CHAVE_ORIGEM) ?? "{}") as OrigemCadastro;
    } catch {
        return {};
    }
};

/** Cupom do link; vazio quando a visita não trouxe nenhum. */
export const lerCupom = (): string => {
    try {
        return sessionStorage.getItem(CHAVE_CUPOM) ?? "";
    } catch {
        return "";
    }
};
