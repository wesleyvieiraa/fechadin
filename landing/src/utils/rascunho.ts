import type { DadosFormularioCadastro } from "@fechadin/shared";

const CHAVE_RASCUNHO = "fechadin-cadastro";
const VALIDADE_MS = 7 * 24 * 60 * 60 * 1000;

/** Senha e aceite dos termos ficam de fora: são sempre informados na hora. */
const CAMPOS_RASCUNHO = ["nome", "email", "whatsapp", "ramo", "ramo_outro", "plano_id"] as const;

export type RascunhoCadastro = Partial<Pick<DadosFormularioCadastro, (typeof CAMPOS_RASCUNHO)[number]>>;

export const salvarRascunho = (valores: Partial<DadosFormularioCadastro>) => {
    const rascunho = Object.fromEntries(CAMPOS_RASCUNHO.map((campo) => [campo, valores[campo]]));

    try {
        localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify({ salvo_em: Date.now(), valores: rascunho }));
    } catch {
        // Sem armazenamento disponível o cadastro segue sem rascunho.
    }
};

/** Vazio sem rascunho neste navegador ou depois da validade. */
export const lerRascunho = (): RascunhoCadastro => {
    try {
        const guardado = JSON.parse(localStorage.getItem(CHAVE_RASCUNHO) ?? "null") as {
            salvo_em: number;
            valores: RascunhoCadastro;
        } | null;

        return guardado && Date.now() - guardado.salvo_em < VALIDADE_MS ? guardado.valores : {};
    } catch {
        return {};
    }
};

export const limparRascunho = () => {
    try {
        localStorage.removeItem(CHAVE_RASCUNHO);
    } catch {
        // Sem armazenamento não há rascunho para apagar.
    }
};
