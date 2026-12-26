import type { CampoOrcamento, ConteudoOrcamento, FormatoPdf } from "@fechadin/shared";

export type PropsLayout = {
    conteudo: ConteudoOrcamento;
    logoUrl: string | null;
    camposVisiveis: CampoOrcamento[];
    /** URL da foto por posição do item; usada só no layout de catálogo. */
    imagens?: Record<number, string>;
    formato: FormatoPdf;
};
