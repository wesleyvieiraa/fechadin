import { calcularParcelamento, type DadosOrcamento, formatarParcelamento } from "@fechadin/shared";
import { type Control, useWatch } from "react-hook-form";

import styles from "../../../styles/ValorParcela.module.css";
import * as OrcamentosUtils from "./OrcamentosUtils";

/** Parcela calculada durante o preenchimento, como sai no orçamento; vazio enquanto falta um dado da conta. */
export default function ValorParcela({ controle }: { controle: Control<DadosOrcamento> }) {
    const [itens, descontoCentavos, parcelas, acrescimoPercentual] = useWatch({
        control: controle,
        name: ["itens", "desconto_centavos", "parcelas", "acrescimo_percentual"],
    });
    const { total_centavos } = OrcamentosUtils.calcularTotais(itens, descontoCentavos);
    const parcelamento = calcularParcelamento(total_centavos, { parcelas, acrescimo_percentual: acrescimoPercentual });

    return (
        <p className={styles.parcela} aria-live="polite">
            {parcelamento ? (
                <span className="ds-entrada">
                    No orçamento: <strong>{formatarParcelamento(parcelamento)}</strong>
                </span>
            ) : null}
        </p>
    );
}
