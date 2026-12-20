export const TipoConsentimento = {
    TERMOS: "termos",
    PRIVACIDADE: "privacidade",
    COOKIES: "cookies",
    DPA: "dpa",
    MARKETING: "marketing",
} as const;

export type TipoConsentimento = (typeof TipoConsentimento)[keyof typeof TipoConsentimento];

/** Documentos que todo usuário aceita no cadastro e de novo a cada versão publicada. */
export const DOCUMENTOS_LEGAIS = [
    TipoConsentimento.TERMOS,
    TipoConsentimento.PRIVACIDADE,
    TipoConsentimento.COOKIES,
    TipoConsentimento.DPA,
] as const;

export type DocumentoLegal = (typeof DOCUMENTOS_LEGAIS)[number];

/**
 * Versão publicada de cada documento, gravada junto com o aceite. Mude junto com o texto da landing: versão nova
 * faz a plataforma pedir o aceite de novo.
 */
export const VERSOES_DOCUMENTO: Record<DocumentoLegal, string> = {
    termos: "2026-12-20",
    privacidade: "2026-12-20",
    cookies: "2026-12-20",
    dpa: "2026-12-20",
};

export const NOMES_DOCUMENTO_LEGAL: Record<DocumentoLegal, string> = {
    termos: "Termos de uso",
    privacidade: "Política de privacidade",
    cookies: "Política de cookies",
    dpa: "Acordo de tratamento de dados",
};

/** Caminho de cada documento na landing. */
export const CAMINHOS_DOCUMENTO_LEGAL: Record<DocumentoLegal, string> = {
    termos: "/termos/",
    privacidade: "/privacidade/",
    cookies: "/cookies/",
    dpa: "/dpa/",
};
