import type { AparenciaOrcamento } from "./orcamento";

/** Modelo do orçamento como sai no PDF, devolvido por `GET /web/template`. */
export type TemplateEmpresa = AparenciaOrcamento & {
    /** `false` quando o plano só permite mudar o logo e a cor principal. */
    personalizavel: boolean;
    com_marca_dagua: boolean;
};
