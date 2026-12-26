import { formatarCentavos } from "./dinheiro";
import type { ConteudoOrcamento, ParcelamentoOrcamento } from "./tipos/orcamento";

const PARCELA_MINIMA_CENTAVOS = 100;

type CondicaoParcelamento = { parcelas?: number | null; acrescimo_percentual?: number | null };

/** `null` sem os dois campos preenchidos ou quando a parcela fica abaixo de R$ 1,00. */
export const calcularParcelamento = (
    totalCentavos: number,
    { parcelas, acrescimo_percentual }: CondicaoParcelamento,
): ParcelamentoOrcamento | null => {
    if (typeof parcelas !== "number" || typeof acrescimo_percentual !== "number") {
        return null;
    }

    // Percentual em centésimos e conta em inteiros, para não herdar o erro do ponto flutuante.
    const fator = BigInt(10_000 + Math.round(acrescimo_percentual * 100));
    const totalPrazo = Number((BigInt(totalCentavos) * fator + 5_000n) / 10_000n);
    const valorParcela = Math.round(totalPrazo / parcelas);

    if (valorParcela < PARCELA_MINIMA_CENTAVOS) {
        return null;
    }

    return {
        parcelas,
        acrescimo_percentual,
        valor_parcela_centavos: valorParcela,
        total_centavos: totalPrazo,
    };
};

/** "12x de R$ 100,00 sem juros" ou "12x de R$ 110,00 (total a prazo: R$ 1.320,00)". */
export const formatarParcelamento = ({
    parcelas,
    acrescimo_percentual,
    valor_parcela_centavos,
    total_centavos,
}: ParcelamentoOrcamento): string => {
    const parcela = `${parcelas}x de ${formatarCentavos(valor_parcela_centavos)}`;

    return acrescimo_percentual > 0
        ? `${parcela} (total a prazo: ${formatarCentavos(total_centavos)})`
        : `${parcela} sem juros`;
};

/** Texto da forma de pagamento e, na linha de baixo, o valor da parcela. */
export const montarTextoPagamento = ({
    pagamento,
    parcelamento,
}: Pick<ConteudoOrcamento, "pagamento" | "parcelamento">): string => {
    return [pagamento, parcelamento && formatarParcelamento(parcelamento)].filter(Boolean).join("\n");
};
