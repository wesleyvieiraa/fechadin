import { z } from "zod";

import { limparDocumento, validarDocumento } from "../documentos";
import { UFS } from "../estados";
import { extrairDigitos } from "../telefone";
import { camposParcelamento, exigirParcelamentoCompleto } from "./parcelamento";
import { camposRamo, exigirRamoOutro } from "./ramo";

const textoOpcional = (maximo: number) => z.string().trim().max(maximo, `Use até ${maximo} caracteres.`);

export const esquemaMarcaEmpresa = exigirRamoOutro(
    z.object({
        nome: z.string().trim().min(1, "Informe o nome da empresa.").max(120, "Use até 120 caracteres no nome."),
        /** Vazio quando não informado; sai do schema sem pontuação. */
        documento: z
            .string()
            .transform(limparDocumento)
            .refine((documento) => !documento || validarDocumento(documento), "Confira o CPF ou CNPJ."),
        ...camposRamo,
        cor_principal: z
            .string("Escolha a cor principal.")
            .regex(/^#[0-9a-f]{6}$/i, "Escolha a cor principal.")
            .toLowerCase(),
    }),
);

export type DadosMarcaEmpresa = z.infer<typeof esquemaMarcaEmpresa>;

export const esquemaContatoEmpresa = z.object({
    /** Só os dígitos, com DDD. */
    telefone: z
        .string()
        .transform(extrairDigitos)
        .pipe(z.string().regex(/^[1-9]{2}(9\d{8}|[2-5]\d{7})$/, "Informe o telefone com DDD.")),
    email: z.union([z.literal(""), z.email("Informe um e-mail válido.").max(254, "Informe um e-mail válido.")]),
    /** Vazio quando não informado; sai do schema só com os dígitos. */
    cep: z
        .string()
        .transform(extrairDigitos)
        .pipe(z.string().regex(/^(\d{8})?$/, "Informe os 8 dígitos do CEP.")),
    logradouro: textoOpcional(160),
    numero: textoOpcional(20),
    complemento: textoOpcional(80),
    bairro: textoOpcional(80),
    cidade: z.string().trim().min(1, "Informe a cidade.").max(80, "Use até 80 caracteres."),
    uf: z.enum(UFS, "Escolha o estado."),
});

export type DadosContatoEmpresa = z.infer<typeof esquemaContatoEmpresa>;

export const esquemaCondicoesEmpresa = z
    .object({
        pagamento_padrao: z
            .string()
            .trim()
            .min(1, "Informe como você costuma receber.")
            .max(200, "Use até 200 caracteres."),
        parcelas_padrao: camposParcelamento.parcelas,
        acrescimo_padrao_percentual: camposParcelamento.acrescimo_percentual,
        validade_padrao_dias: z
            .number("Informe a validade em dias.")
            .int("Informe a validade em dias.")
            .min(1, "Use pelo menos 1 dia.")
            .max(365, "Use até 365 dias."),
        observacoes_padrao: textoOpcional(1000),
    })
    .superRefine(exigirParcelamentoCompleto("parcelas_padrao", "acrescimo_padrao_percentual"));

export type DadosCondicoesEmpresa = z.infer<typeof esquemaCondicoesEmpresa>;
