import {
    type CondicoesCobranca,
    esquemaCondicoesCobranca,
    MAXIMO_ETAPAS_PAGAMENTO,
    MetodoPagamento,
    PARCELAS_MAXIMAS_LINK,
    ResponsavelTaxa,
    TipoValorEtapa,
} from "@fechadin/shared";

import type { SaidaIa } from "../../integracoes/ia/ia.tarefas";

export type CobrancaIa = SaidaIa<"extracao_orcamento">["orcamentos"][number]["cobranca"];
type EtapaIa = CobrancaIa["etapas"][number];

const AVISO_PARCELAS = `Pelo link, o cartão vai até ${PARCELAS_MAXIMAS_LINK}x. Deixei em ${PARCELAS_MAXIMAS_LINK}x.`;
const AVISO_ETAPAS = "Não consegui fechar as etapas do pagamento. Confira como ficou.";

/** Diferença aceita na soma das porcentagens, para três partes de 33,33% fecharem. */
const FOLGA_PERCENTUAL = 0.1;

export const limitarParcelas = (parcelas: number, avisos: string[]): number => {
    if (parcelas > PARCELAS_MAXIMAS_LINK) {
        avisos.push(AVISO_PARCELAS);
    }

    return Math.min(Math.max(Math.round(parcelas), 1), PARCELAS_MAXIMAS_LINK);
};

/** Com parcelas e sem dizer de quem é a taxa, ela vai para o cliente: a empresa não absorve sem ter dito. */
export const resolverTaxa = (taxa: CobrancaIa["taxa_cartao"], parcelas: number): ResponsavelTaxa => {
    if (taxa !== "nao_dita") {
        return taxa;
    }

    return parcelas > 1 ? ResponsavelTaxa.CLIENTE : ResponsavelTaxa.EMPRESA;
};

/** A última etapa vira o restante; as que não chegam a 100% ganham uma. `null` quando não dá para fechar. */
const converterEtapas = (etapas: EtapaIa[]): CondicoesCobranca["etapas"] | null => {
    const validas = etapas.filter(({ percentual, valor_reais }) => percentual > 0 || valor_reais > 0);
    const nomear = ({ rotulo }: EtapaIa, i: number) => rotulo.trim().slice(0, 40) || `Etapa ${i + 1}`;
    const restante = (descricao: string) => ({ descricao, tipo: TipoValorEtapa.RESTANTE, valor: null });
    const ultima = etapas.at(-1);

    if (!ultima) {
        return [restante("Pagamento")];
    }

    const soPercentuais = etapas.every(({ percentual }) => percentual > 0);
    const soma = etapas.reduce((total, { percentual }) => total + percentual, 0);

    if (soPercentuais && soma > 100 + FOLGA_PERCENTUAL) {
        return null;
    }

    const converter = (etapa: EtapaIa, i: number) => {
        return etapa.percentual > 0
            ? {
                  descricao: nomear(etapa, i),
                  tipo: TipoValorEtapa.PERCENTUAL,
                  valor: Number(etapa.percentual.toFixed(2)),
              }
            : {
                  descricao: nomear(etapa, i),
                  tipo: TipoValorEtapa.VALOR,
                  valor: Math.round(Number(`${etapa.valor_reais}e2`)),
              };
    };

    if (soPercentuais && soma < 100 - FOLGA_PERCENTUAL) {
        return [...etapas.map(converter), restante("Restante")];
    }

    // Só a última pode vir sem valor: é a que cobra o que sobrar.
    if (validas.length < etapas.length - 1 || etapas.slice(0, -1).some((etapa) => !validas.includes(etapa))) {
        return null;
    }

    return [...etapas.slice(0, -1).map(converter), restante(nomear(ultima, etapas.length - 1))];
};

/** A mensagem disse alguma coisa que serve para cobrar pelo link. */
export const temCondicao = ({ etapas, metodos, parcelas_cartao }: CobrancaIa): boolean => {
    return etapas.length > 0 || metodos.length > 0 || parcelas_cartao > 1;
};

/**
 * Condições que o link sabe cobrar, a partir do que a IA leu; sem forma dita, entram todas. `null` quando a pessoa
 * recebe por fora ou quando as etapas não fecham.
 */
export const converter = (dados: CobrancaIa, avisos: string[]): CondicoesCobranca | null => {
    const { etapas, metodos, parcelas_cartao, taxa_cartao } = dados;
    const ditos = Object.values(MetodoPagamento).filter((metodo) => metodos.includes(metodo));

    if (metodos.includes("outro") || !temCondicao(dados)) {
        return null;
    }

    const parcelas = limitarParcelas(parcelas_cartao, avisos);
    const comCartao = parcelas > 1 && ditos.length > 0 && !ditos.includes(MetodoPagamento.CARTAO);
    const { data } = esquemaCondicoesCobranca.safeParse({
        etapas: etapas.length > MAXIMO_ETAPAS_PAGAMENTO ? null : converterEtapas(etapas),
        metodos: ditos.length === 0 ? Object.values(MetodoPagamento) : [...ditos, ...(comCartao ? ["cartao"] : [])],
        parcelas,
        taxa_por: resolverTaxa(taxa_cartao, parcelas),
    });

    if (!data) {
        avisos.push(AVISO_ETAPAS);
    }

    return data ?? null;
};

/** As condições no formato em que a IA as devolve. */
export const descreverParaIa = ({ etapas, metodos, parcelas, taxa_por }: CondicoesCobranca) => ({
    etapas:
        etapas.length === 1
            ? []
            : etapas.map(({ descricao, tipo, valor }) => ({
                  rotulo: descricao,
                  percentual: tipo === TipoValorEtapa.PERCENTUAL ? valor : 0,
                  valor_reais: tipo === TipoValorEtapa.VALOR ? valor! / 100 : 0,
              })),
    metodos,
    parcelas_cartao: parcelas,
    taxa_cartao: taxa_por,
});
