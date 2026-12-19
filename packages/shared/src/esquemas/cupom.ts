import { z } from "zod";

import { CicloAssinatura } from "../enums/ciclo-assinatura";
import { TipoDesconto } from "../enums/tipo-desconto";
import { esquemaFiltrosListagem } from "./listagem";

/** Código já normalizado: maiúsculas, sem espaços nas pontas. */
export const esquemaCodigoCupom = z
    .string("Informe o código do cupom.")
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,30}$/, "Use de 3 a 30 letras sem acento, números, hífen ou sublinhado.");

/** Campo opcional da contratação: vazio mantém o cupom que já estiver na assinatura. */
export const esquemaCupomOpcional = z.literal("").or(esquemaCodigoCupom);

/** Campos que continuam editáveis depois de criado o cupom. */
const camposEditaveis = {
    descricao: z.string().trim().max(120, "Use até 120 caracteres na descrição."),
    valido_ate: z.iso.date("Informe uma data válida.").or(z.literal("")),
    limite_usos: z
        .number("Informe o limite de usos.")
        .int("Informe um número inteiro.")
        .min(1, "O limite é de pelo menos 1 uso.")
        .max(1_000_000, "O limite máximo é 1.000.000 de usos.")
        .nullable(),
    plano_ids: z.array(z.uuid("Plano inválido.")),
    ciclo: z.enum(CicloAssinatura, "Escolha mensal, anual ou os dois.").nullable(),
};

export const esquemaEdicaoCupom = z.object(camposEditaveis);

export type DadosEdicaoCupom = z.infer<typeof esquemaEdicaoCupom>;

/** Código, desconto e duração não mudam depois de criado o cupom. */
export const esquemaCupom = z
    .object({
        codigo: esquemaCodigoCupom,
        tipo_desconto: z.enum(TipoDesconto, "Escolha o tipo de desconto."),
        valor_desconto: z
            .number("Informe o desconto.")
            .int("Informe o desconto em número inteiro.")
            .min(1, "Informe um desconto maior que zero.")
            .max(99_999_999, "O desconto máximo é R$ 999.999,99."),
        quantidade_faturas: z
            .number("Informe em quantas faturas o desconto vale.")
            .int("Informe um número inteiro de faturas.")
            .min(1, "O desconto vale em pelo menos 1 fatura.")
            .max(120, "O máximo é 120 faturas.")
            .nullable(),
        ...camposEditaveis,
    })
    .refine((cupom) => cupom.tipo_desconto !== TipoDesconto.PERCENTUAL || cupom.valor_desconto <= 100, {
        path: ["valor_desconto"],
        message: "O percentual vai de 1 a 100.",
    });

export type DadosCupom = z.infer<typeof esquemaCupom>;

export const SITUACOES_CUPOM = ["todas", "ativo", "vencido", "esgotado", "desativado"] as const;

export type SituacaoCupom = Exclude<(typeof SITUACOES_CUPOM)[number], "todas">;

export const esquemaFiltrosCupons = esquemaFiltrosListagem.extend({
    situacao: z.enum(SITUACOES_CUPOM),
    ordenar_por: z.enum(["codigo", "criado_em", "usos"]),
});

export type FiltrosCupons = z.infer<typeof esquemaFiltrosCupons>;

export const esquemaFiltrosUsosCupom = esquemaFiltrosListagem.pick({ page: true, rows: true });

export type FiltrosUsosCupom = z.infer<typeof esquemaFiltrosUsosCupom>;

/** Prévia do desconto na tela de contratação. */
export const esquemaConsultaCupom = z.object({
    plano_id: z.uuid("Escolha um plano."),
    ciclo: z.enum(CicloAssinatura, "Escolha mensal ou anual."),
    codigo: esquemaCodigoCupom,
});

export type DadosConsultaCupom = z.infer<typeof esquemaConsultaCupom>;
