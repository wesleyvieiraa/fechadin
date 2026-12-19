import { z } from "zod";

import { RamoAtividade } from "../enums/ramo-atividade";

export const TAMANHO_MAXIMO_RAMO_OUTRO = 60;

/** Campos do ramo; o formulário que os usa também passa por `exigirRamoOutro`. */
export const camposRamo = {
    ramo: z.enum(RamoAtividade, "Escolha o ramo de atividade."),
    /** Nome do ramo escrito pelo usuário; só vale com `ramo` igual a "outro". */
    ramo_outro: z
        .string()
        .trim()
        .max(TAMANHO_MAXIMO_RAMO_OUTRO, `Use até ${TAMANHO_MAXIMO_RAMO_OUTRO} caracteres no ramo.`)
        .optional(),
};

const esquemaRamo = z.object(camposRamo);

type DadosRamo = z.infer<typeof esquemaRamo>;

/** Torna `ramo_outro` obrigatório com o ramo "outro". Roda mesmo com erro em outros campos, para mostrar todos juntos. */
export const exigirRamoOutro = <Esquema extends z.ZodType<DadosRamo>>(esquema: Esquema) => {
    return esquema.refine(({ ramo, ramo_outro }) => ramo !== RamoAtividade.OUTRO || Boolean(ramo_outro), {
        path: ["ramo_outro"],
        message: "Informe o seu ramo.",
        when: ({ value }) => esquemaRamo.safeParse(value).success,
    });
};

/** Valor a gravar: `null` quando o ramo é um dos da lista. */
export const resolverRamoOutro = ({ ramo, ramo_outro }: DadosRamo): string | null => {
    return ramo === RamoAtividade.OUTRO ? (ramo_outro ?? null) : null;
};
