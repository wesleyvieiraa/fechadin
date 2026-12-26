import type { FormatoPdf } from "@fechadin/shared";

/** Medidas em milímetros. `margem_topo` só existe da segunda página em diante. */
export type MedidasFolha = {
    largura: number;
    altura: number;
    margem_topo: number;
    margem_base: number;
    margem_lateral: number;
};

export const MEDIDAS_FOLHA: Record<FormatoPdf, MedidasFolha> = {
    a4: { largura: 210, altura: 297, margem_topo: 14, margem_base: 16, margem_lateral: 14 },
    celular: { largura: 108, altura: 192, margem_topo: 8, margem_base: 12, margem_lateral: 7 },
};

/** Altura que a marca d'água ocupa em cada página. */
export const calcularAlturaUtil = ({ altura, margem_topo, margem_base }: MedidasFolha): number => {
    return altura - margem_topo - margem_base;
};
