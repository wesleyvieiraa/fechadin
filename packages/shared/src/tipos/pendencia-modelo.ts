import type { DadosTemplate } from "../esquemas/template";

/** Mudanças no modelo do orçamento propostas na conversa; só traz o que muda. */
export type AlteracaoModelo = {
    dados: Partial<DadosTemplate>;
    /** Arquivo da conversa que vira o logo; `null` tira o logo e a ausência mantém o atual. */
    logo_chave?: string | null;
    /** Como a pessoa chamou cada cor ("vermelho"), para o texto da confirmação. */
    nomes_cores: { cor_principal?: string; cor_secundaria?: string };
};

/** O que o "sim" confirma na etapa `aguardando_modelo` da conversa. */
export type PendenciaModelo =
    | { tipo: "aplicar"; alteracao: AlteracaoModelo }
    /** Gerar de novo o último orçamento com o modelo recém-salvo. */
    | { tipo: "refazer"; orcamento_id: string };
