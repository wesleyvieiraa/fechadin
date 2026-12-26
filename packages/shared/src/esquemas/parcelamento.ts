import { z } from "zod";

export const PARCELAS_MAXIMAS = 21;

export const camposParcelamento = {
    /** Vazio quando o orçamento não mostra o valor da parcela. */
    parcelas: z
        .number("Informe o número de parcelas.")
        .int("Informe o número de parcelas.")
        .min(2, "Use pelo menos 2 parcelas.")
        .max(PARCELAS_MAXIMAS, `Use até ${PARCELAS_MAXIMAS} parcelas.`)
        .nullish(),
    /** Sobre o total do orçamento; 0 quando é sem juros. */
    acrescimo_percentual: z
        .number("Informe o acréscimo.")
        .nonnegative("O acréscimo não pode ser negativo.")
        .max(100, "Use até 100%.")
        .refine((percentual) => Number(percentual.toFixed(2)) === percentual, "Use até 2 casas no acréscimo.")
        .nullish(),
};

/** Recusa um dos dois campos preenchido sem o outro, com o erro no que falta. */
export const exigirParcelamentoCompleto = <Parcelas extends string, Acrescimo extends string>(
    campoParcelas: Parcelas,
    campoAcrescimo: Acrescimo,
) => {
    return (dados: { [Campo in Parcelas | Acrescimo]?: number | null }, contexto: z.RefinementCtx) => {
        const temParcelas = typeof dados[campoParcelas] === "number";
        const temAcrescimo = typeof dados[campoAcrescimo] === "number";

        if (temParcelas && !temAcrescimo) {
            contexto.addIssue({
                code: "custom",
                path: [campoAcrescimo],
                message: "Informe o acréscimo. Use 0 para sem juros.",
            });
        }

        if (temAcrescimo && !temParcelas) {
            contexto.addIssue({
                code: "custom",
                path: [campoParcelas],
                message: "Informe o número de parcelas.",
            });
        }
    };
};
