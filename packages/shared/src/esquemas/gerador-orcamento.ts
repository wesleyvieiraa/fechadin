import { z } from "zod";

import { esquemaClienteOrcamento } from "./cliente";
import { esquemaContatoEmpresa } from "./dados-empresa";
import { esquemaOrcamento } from "./orcamento";

/** Gerador grátis da landing: o PDF sai no navegador, sem conta e sem enviar nada para a API. */
export const esquemaGeradorOrcamento = z.object({
    prestador: z.object({
        nome: z
            .string()
            .trim()
            .min(1, "Informe o seu nome ou o da sua empresa.")
            .max(120, "Use até 120 caracteres no nome."),
        telefone: z.union([z.literal(""), esquemaContatoEmpresa.shape.telefone]),
        email: esquemaContatoEmpresa.shape.email,
    }),
    cliente: esquemaClienteOrcamento.pick({ nome: true, telefone: true }),
    itens: esquemaOrcamento.shape.itens,
    desconto_centavos: esquemaOrcamento.shape.desconto_centavos,
    validade_dias: esquemaOrcamento.shape.validade_dias,
    pagamento: esquemaOrcamento.shape.pagamento,
    observacoes: esquemaOrcamento.shape.observacoes,
});

export type EntradaGeradorOrcamento = z.input<typeof esquemaGeradorOrcamento>;
export type DadosGeradorOrcamento = z.output<typeof esquemaGeradorOrcamento>;
