import { type DadosOrcamento, formatarCentavos } from "@fechadin/shared";
import { type Control, useWatch } from "react-hook-form";

import CampoNumero from "../../../components/CampoNumero";
import ValorVivo from "../../../components/ValorVivo";
import styles from "../../../styles/ResumoTotais.module.css";
import * as OrcamentosUtils from "./OrcamentosUtils";

/** Conta de conferência durante o preenchimento; o valor gravado é o que a API calcula. */
export default function ResumoTotais({ controle }: { controle: Control<DadosOrcamento> }) {
    const [itens, descontoCentavos] = useWatch({ control: controle, name: ["itens", "desconto_centavos"] });
    const subtotalCentavos = itens.reduce((soma, item) => soma + OrcamentosUtils.calcularParcial(item), 0);

    return (
        <div className={styles.totais}>
            <p className={styles.subtotal}>
                <span>Subtotal</span>
                <span>{formatarCentavos(subtotalCentavos)}</span>
            </p>
            <div className={styles.desconto}>
                <CampoNumero controle={controle} nome="desconto_centavos" rotulo="Desconto" formato="moeda" />
            </div>
            <p className={styles.total} aria-live="polite">
                <span>Total</span>
                <strong>
                    <ValorVivo valor={formatarCentavos(Math.max(0, subtotalCentavos - (descontoCentavos ?? 0)))} />
                </strong>
            </p>
        </div>
    );
}
