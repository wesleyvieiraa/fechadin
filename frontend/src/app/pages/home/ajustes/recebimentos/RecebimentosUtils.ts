import {
    aplicarMascaraCep,
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    type DadosAtivarRecebimento,
    type DadosEmpresa,
    extrairDigitos,
    formatarWaId,
    NOMES_TIPO_CHAVE_PIX,
    NOMES_TIPO_EMPRESA_CONTA,
    TipoChavePix,
    type Transferencia,
} from "@fechadin/shared";
import type { DefaultValues } from "react-hook-form";

const montarOpcoes = <Valor extends string>(nomes: Record<Valor, string>) => {
    return Object.entries<string>(nomes).map(([valor, rotulo]) => ({ valor, rotulo }));
};

export const OPCOES_TIPO_EMPRESA = montarOpcoes(NOMES_TIPO_EMPRESA_CONTA);

export const OPCOES_TIPO_CHAVE = montarOpcoes(NOMES_TIPO_CHAVE_PIX);

const TAMANHO_CNPJ = 14;

export const ehCnpj = (documento: string): boolean => extrairDigitos(documento).length === TAMANHO_CNPJ;

/** Parte do cadastro da empresa; o que faltar a pessoa preenche. */
export const montarTitular = (empresa: DadosEmpresa, emailConta: string): DefaultValues<DadosAtivarRecebimento> => ({
    nome: empresa.nome,
    documento: aplicarMascaraDocumento(empresa.documento ?? ""),
    data_nascimento: "",
    tipo_empresa: null,
    email: empresa.email ?? emailConta,
    celular: empresa.telefone ? aplicarMascaraTelefone(empresa.telefone) : formatarWaId(empresa.wa_id),
    renda_mensal_centavos: undefined,
    cep: aplicarMascaraCep(empresa.cep ?? ""),
    logradouro: empresa.logradouro ?? "",
    numero: empresa.numero ?? "",
    complemento: empresa.complemento ?? "",
    bairro: empresa.bairro ?? "",
    cidade: empresa.cidade ?? "",
    uf: empresa.uf ?? undefined,
    aceite: false as true,
});

/** Máscara da chave enquanto é digitada; e-mail e chave aleatória ficam como estão. */
export const formatarChave = (tipo: TipoChavePix, chave: string): string => {
    if (tipo === TipoChavePix.CPF || tipo === TipoChavePix.CNPJ) {
        return aplicarMascaraDocumento(chave);
    }

    return tipo === TipoChavePix.TELEFONE ? aplicarMascaraTelefone(chave) : chave;
};

/** "CPF 123.456.789-09". */
export const descreverChave = ({ tipo_chave, chave_pix }: Pick<Transferencia, "tipo_chave" | "chave_pix">): string => {
    return `${NOMES_TIPO_CHAVE_PIX[tipo_chave]} ${formatarChave(tipo_chave, chave_pix)}`;
};
