import { z } from "zod";

import { validarDocumento } from "../documentos";
import { CicloAssinatura } from "../enums/ciclo-assinatura";
import { esquemaCupomOpcional } from "./cupom";
import { esquemaContatoEmpresa, esquemaMarcaEmpresa } from "./dados-empresa";
import { esquemaFiltrosListagem } from "./listagem";

export const esquemaEscolhaPlano = z.object({
    plano_id: z.uuid("Escolha um plano."),
    ciclo: z.enum(CicloAssinatura, "Escolha mensal ou anual."),
});

export type DadosEscolhaPlano = z.infer<typeof esquemaEscolhaPlano>;

const { cep, logradouro, numero, complemento, bairro, cidade, uf } = esquemaContatoEmpresa.shape;

/** Endereço completo de quem paga; só o complemento pode ficar vazio. */
export const esquemaEnderecoCobranca = z.object({
    cep: cep.refine(Boolean, "Informe o CEP."),
    logradouro: logradouro.min(1, "Informe a rua ou avenida."),
    numero: numero.min(1, "Informe o número."),
    complemento,
    bairro: bairro.min(1, "Informe o bairro."),
    cidade,
    uf,
});

export type EnderecoCobranca = z.infer<typeof esquemaEnderecoCobranca>;

/** Documento e endereço de quem paga, obrigatórios; cupom vazio mantém o que já está na assinatura. */
export const esquemaContratacao = esquemaEscolhaPlano.extend({
    ...esquemaEnderecoCobranca.shape,
    documento: esquemaMarcaEmpresa.shape.documento.refine(validarDocumento, "Informe o CPF ou CNPJ."),
    cupom: esquemaCupomOpcional,
});

export type DadosContratacao = z.infer<typeof esquemaContratacao>;

export const esquemaFiltrosFaturas = esquemaFiltrosListagem.pick({ page: true, rows: true });

export type FiltrosFaturas = z.infer<typeof esquemaFiltrosFaturas>;

export const SITUACOES_ASSINATURA_ADMIN = [
    "todas",
    "em_teste",
    "ativa",
    "em_atraso",
    "bloqueada",
    "cancelada",
    "cortesia",
] as const;

export type SituacaoAssinaturaAdmin = (typeof SITUACOES_ASSINATURA_ADMIN)[number];

/** Lista de assinaturas do admin; `cortesia` separa as cortesias, que não entram nas outras situações. */
export const esquemaFiltrosAssinaturasAdmin = esquemaFiltrosListagem.extend({
    situacao: z.enum(SITUACOES_ASSINATURA_ADMIN),
    ordenar_por: z.enum(["cliente", "mensalidade", "fim_acesso"]),
});

export type FiltrosAssinaturasAdmin = z.infer<typeof esquemaFiltrosAssinaturasAdmin>;

export const SITUACOES_FATURA_ADMIN = ["todas", "em_aberto", "vencida", "paga", "cancelada", "estornada"] as const;

export type SituacaoFaturaAdmin = (typeof SITUACOES_FATURA_ADMIN)[number];

/** Lista de faturas do admin; `em_aberto` são as pendentes que ainda não venceram. */
export const esquemaFiltrosFaturasAdmin = esquemaFiltrosListagem.extend({
    situacao: z.enum(SITUACOES_FATURA_ADMIN),
    ordenar_por: z.enum(["vencimento", "valor"]),
});

export type FiltrosFaturasAdmin = z.infer<typeof esquemaFiltrosFaturasAdmin>;
