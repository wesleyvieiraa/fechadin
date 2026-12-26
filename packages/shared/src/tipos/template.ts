import type { FormatoPdf } from "../enums/formato-pdf";
import type { AparenciaOrcamento } from "./orcamento";

/** Modelo do orçamento como sai no PDF, devolvido por `GET /web/template`. */
export type TemplateEmpresa = AparenciaOrcamento & {
    /** Arquivo que vai no WhatsApp quando o orçamento fica pronto. */
    formato_envio: FormatoPdf;
    /** `false` quando o plano só permite mudar o logo, a cor principal e o formato de envio. */
    personalizavel: boolean;
    com_marca_dagua: boolean;
};
