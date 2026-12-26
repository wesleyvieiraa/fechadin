import {
    ChaveFuncionalidade,
    type DadosPlano,
    formatarCentavos,
    NOMES_FUNCIONALIDADE,
    type Plano,
    type PlanoVersao,
} from "@fechadin/shared";
import type { DefaultValues } from "react-hook-form";

export const OPCOES_FUNCIONALIDADE = Object.values(ChaveFuncionalidade).map((chave) => ({
    valor: chave,
    rotulo: NOMES_FUNCIONALIDADE[chave],
}));

export const valoresIniciais = (plano?: Plano): DefaultValues<DadosPlano> => ({
    nome: plano?.nome ?? "",
    preco_centavos: plano?.versao_atual.preco_centavos,
    orcamentos_por_dia: plano?.versao_atual.orcamentos_por_dia ?? null,
    orcamentos_por_mes: plano?.versao_atual.orcamentos_por_mes ?? null,
    funcionalidades: plano?.versao_atual.funcionalidades ?? [],
    mais_vendido: plano?.mais_vendido ?? false,
});

export const descreverPreco = ({ preco_centavos }: PlanoVersao): string => {
    return preco_centavos === 0 ? "Grátis" : `${formatarCentavos(preco_centavos)}/mês`;
};

export const descreverModulos = ({ funcionalidades }: PlanoVersao): string => {
    return funcionalidades.map((chave) => NOMES_FUNCIONALIDADE[chave]).join(", ") || "Nenhum módulo";
};
