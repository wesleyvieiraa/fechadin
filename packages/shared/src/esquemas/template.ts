import { z } from "zod";

import { CampoOrcamento } from "../enums/campo-orcamento";
import { FonteTemplate } from "../enums/fonte-template";
import { FormatoPdf } from "../enums/formato-pdf";
import { LayoutTemplate } from "../enums/layout-template";
import { esquemaMarcaEmpresa } from "./dados-empresa";

/** O que qualquer plano pode mudar no modelo, além do logo. */
export const esquemaTemplateBasico = z.object({
    cor_principal: esquemaMarcaEmpresa.shape.cor_principal,
    /** Arquivo que vai no WhatsApp; os dois formatos são sempre gerados. */
    formato_envio: z.enum(FormatoPdf, "Escolha o PDF que vai no WhatsApp."),
});

export type DadosTemplateBasico = z.infer<typeof esquemaTemplateBasico>;

export const esquemaTemplate = esquemaTemplateBasico.extend({
    layout: z.enum(LayoutTemplate, "Escolha o modelo do PDF."),
    /** `null` usa os tons neutros do modelo. */
    cor_secundaria: z
        .string("Escolha a cor secundária.")
        .regex(/^#[0-9a-f]{6}$/i, "Escolha a cor secundária.")
        .toLowerCase()
        .nullable(),
    fonte: z.enum(FonteTemplate, "Escolha a fonte."),
    campos_visiveis: z
        .array(z.enum(CampoOrcamento))
        .refine((campos) => new Set(campos).size === campos.length, "Há um campo repetido."),
});

export type DadosTemplate = z.infer<typeof esquemaTemplate>;
