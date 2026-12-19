import { z } from "zod";

import { esquemaCondicoesEmpresa } from "./dados-empresa";

/** Campos de texto livre que passam pela correção automática; o limite de cada um é o do formulário. */
export const ESQUEMAS_CAMPO_CORRIGIDO = {
    pagamento_padrao: esquemaCondicoesEmpresa.shape.pagamento_padrao,
    observacoes_padrao: esquemaCondicoesEmpresa.shape.observacoes_padrao,
};

export type CampoCorrigido = keyof typeof ESQUEMAS_CAMPO_CORRIGIDO;

export const esquemaCorrecaoTexto = z.discriminatedUnion("campo", [
    z.object({ campo: z.literal("pagamento_padrao"), texto: ESQUEMAS_CAMPO_CORRIGIDO.pagamento_padrao }),
    z.object({ campo: z.literal("observacoes_padrao"), texto: ESQUEMAS_CAMPO_CORRIGIDO.observacoes_padrao }),
]);

export type DadosCorrecaoTexto = z.infer<typeof esquemaCorrecaoTexto>;

export type TextoCorrigido = { texto: string };
