import { z } from "zod";

import { validarNumeroCartao, validarValidadeCartao } from "../cartao";
import { limparDocumento, validarDocumento } from "../documentos";
import { extrairDigitos } from "../telefone";

const digitos = (formato: RegExp, mensagem: string) => {
    return z.string().transform(extrairDigitos).pipe(z.string().regex(formato, mensagem));
};

/** Cartão e titular; os números saem do schema sem espaços nem pontuação. */
export const esquemaCartao = z.object({
    numero: z.string().transform(extrairDigitos).refine(validarNumeroCartao, "Confira o número do cartão."),
    nome: z.string().trim().min(3, "Informe o nome impresso no cartão.").max(100, "Use até 100 caracteres."),
    /** "MM/AA". */
    validade: z.string().refine((validade) => validarValidadeCartao(validade), "Confira a validade."),
    codigo_seguranca: z.string().regex(/^\d{3,4}$/, "Informe o código de segurança."),
    documento: z.string().transform(limparDocumento).refine(validarDocumento, "Confira o CPF ou CNPJ."),
    telefone: digitos(/^[1-9]{2}(9\d{8}|[2-5]\d{7})$/, "Informe o telefone com DDD."),
    cep: digitos(/^\d{8}$/, "Informe os 8 dígitos do CEP."),
    numero_endereco: z.string().trim().min(1, "Informe o número.").max(20, "Use até 20 caracteres."),
});

export type DadosCartao = z.infer<typeof esquemaCartao>;
