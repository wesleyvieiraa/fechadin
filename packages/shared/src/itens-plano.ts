import { descreverCota } from "./cota";
import { ChaveFuncionalidade, NOMES_FUNCIONALIDADE } from "./enums/funcionalidade";
import type { PlanoPublico } from "./tipos/plano";

/** Módulos anunciados que ainda não estão no ar; ao lançar um, tire-o daqui e o selo some. */
export const FUNCIONALIDADES_EM_BREVE: ChaveFuncionalidade[] = [
    ChaveFuncionalidade.LINK_PAGAMENTO,
    ChaveFuncionalidade.CATALOGO_IA,
    ChaveFuncionalidade.FOLLOW_UP,
];

/** O que o plano inclui, um texto por item, com a cota primeiro. */
export const listarItensPlano = (plano: PlanoPublico): string[] => {
    const marcaDagua = plano.funcionalidades.includes(ChaveFuncionalidade.SEM_MARCA_DAGUA)
        ? []
        : ["PDF com marca d'água do FechaDin"];
    const modulos = plano.funcionalidades.map((chave) => {
        return `${NOMES_FUNCIONALIDADE[chave]}${FUNCIONALIDADES_EM_BREVE.includes(chave) ? " (em breve)" : ""}`;
    });

    return [descreverCota(plano), ...marcaDagua, ...modulos];
};
