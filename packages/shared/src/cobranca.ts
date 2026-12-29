import { formatarCentavos } from "./dinheiro";
import { MetodoPagamento, ResponsavelTaxa, TipoValorEtapa } from "./enums/cobranca";
import type { CondicoesCobranca, EtapaCondicao } from "./esquemas/cobranca";

const FORMATADOR_PERCENTUAL = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

/** Valor de cada etapa em centavos; a soma é sempre o total, com os centavos da divisão na última. */
export const calcularEtapas = (totalCentavos: number, etapas: EtapaCondicao[]): number[] => {
    const valores = etapas.slice(0, -1).map(({ tipo, valor }) => {
        // Percentual em centésimos e conta em inteiros, para não herdar o erro do ponto flutuante.
        return tipo === TipoValorEtapa.PERCENTUAL
            ? Number((BigInt(totalCentavos) * BigInt(Math.round((valor ?? 0) * 100)) + 5_000n) / 10_000n)
            : (valor ?? 0);
    });

    return [...valores, totalCentavos - valores.reduce((soma, valor) => soma + valor, 0)];
};

const juntar = (partes: string[], conector: string): string => {
    return partes.length > 1 ? `${partes.slice(0, -1).join(", ")} ${conector} ${partes.at(-1)}` : (partes[0] ?? "");
};

const descreverEtapas = (etapas: EtapaCondicao[]): string => {
    const soPercentuais = etapas.slice(0, -1).every(({ tipo }) => tipo === TipoValorEtapa.PERCENTUAL);
    const soma = etapas.slice(0, -1).reduce((total, { valor }) => total + (valor ?? 0), 0);

    return etapas
        .map(({ descricao, tipo, valor }) => {
            if (tipo === TipoValorEtapa.VALOR) {
                return `${descricao}: ${formatarCentavos(valor ?? 0)}`;
            }

            if (tipo === TipoValorEtapa.RESTANTE && !soPercentuais) {
                return `${descricao}: restante`;
            }

            return `${descricao}: ${FORMATADOR_PERCENTUAL.format(valor ?? Number((100 - soma).toFixed(2)))}%`;
        })
        .join("\n");
};

/** Texto das condições como o cliente lê: as etapas, uma por linha, e as formas de pagamento. */
export const descreverCobranca = ({ etapas, metodos, parcelas, taxa_por }: CondicoesCobranca): string => {
    const taxaDoCliente = taxa_por === ResponsavelTaxa.CLIENTE;
    const nomes: Record<MetodoPagamento, string> = {
        pix: "Pix",
        boleto: "boleto",
        cartao: parcelas > 1 ? `cartão em até ${parcelas}x${taxaDoCliente ? "" : " sem juros"}` : "cartão",
    };
    const escolhidos = Object.values(MetodoPagamento)
        .filter((metodo) => metodos.includes(metodo))
        .map((metodo) => nomes[metodo]);
    const formas = juntar(escolhidos, "ou");

    return [
        etapas.length > 1 && descreverEtapas(etapas),
        `${formas.charAt(0).toUpperCase()}${formas.slice(1)}${taxaDoCliente ? ", com a taxa do meio de pagamento" : ""}`,
    ]
        .filter(Boolean)
        .join("\n");
};

/** Condição de uma etapa só, ponto de partida de quem ainda não tem uma. */
export const CONDICOES_COBRANCA_INICIAIS: CondicoesCobranca = {
    etapas: [{ descricao: "Pagamento", tipo: TipoValorEtapa.RESTANTE, valor: null }],
    metodos: [MetodoPagamento.PIX, MetodoPagamento.BOLETO, MetodoPagamento.CARTAO],
    parcelas: 1,
    taxa_por: ResponsavelTaxa.EMPRESA,
};
