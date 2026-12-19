import {
    aplicarMascaraCep,
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    type DadosCondicoesEmpresa,
    type DadosContatoEmpresa,
    type DadosEmpresa,
    type DadosMarcaEmpresa,
    formatarWaId,
} from "@fechadin/shared";
import type { DefaultValues } from "react-hook-form";

export const SUGESTOES_PAGAMENTO = [
    "À vista no Pix",
    "50% de sinal e 50% na entrega",
    "Na entrega do serviço",
    "12x sem juros",
    "12x com taxa",
];

export const SUGESTOES_VALIDADE = [7, 15, 30];

export const montarMarca = (empresa: DadosEmpresa): DefaultValues<DadosMarcaEmpresa> => ({
    nome: empresa.nome,
    documento: aplicarMascaraDocumento(empresa.documento ?? ""),
    ramo: empresa.ramo,
    ramo_outro: empresa.ramo_outro ?? "",
    cor_principal: empresa.cor_principal ?? undefined,
});

/** Enquanto o contato não foi salvo, parte do WhatsApp e do e-mail da conta. */
export const montarContato = (empresa: DadosEmpresa, emailConta: string): DefaultValues<DadosContatoEmpresa> => ({
    telefone: empresa.telefone ? aplicarMascaraTelefone(empresa.telefone) : formatarWaId(empresa.wa_id),
    email: empresa.telefone ? (empresa.email ?? "") : emailConta,
    cep: aplicarMascaraCep(empresa.cep ?? ""),
    logradouro: empresa.logradouro ?? "",
    numero: empresa.numero ?? "",
    complemento: empresa.complemento ?? "",
    bairro: empresa.bairro ?? "",
    cidade: empresa.cidade ?? "",
    uf: empresa.uf ?? undefined,
});

export const montarCondicoes = (empresa: DadosEmpresa): DefaultValues<DadosCondicoesEmpresa> => ({
    pagamento_padrao: empresa.pagamento_padrao ?? "",
    validade_padrao_dias: empresa.validade_padrao_dias ?? undefined,
    observacoes_padrao: empresa.observacoes_padrao ?? "",
});
