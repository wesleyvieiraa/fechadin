import { calcularValorItem, formatarCentavos, type ItemOrcamento } from "@fechadin/shared";

import styles from "../styles/ValorItem.module.css";

/** Total do item; com desconto, o valor cheio aparece antes, menor e riscado. */
export default function ValorItem({ item }: { item: ItemOrcamento }) {
    const possuiDesconto = Boolean(item.desconto_centavos);

    return (
        <span className={`${styles.valor} ${possuiDesconto ? styles.comDesconto : ""}`}>
            {possuiDesconto ? <s>{formatarCentavos(calcularValorItem(item))}</s> : null}
            <span>{formatarCentavos(item.total_centavos)}</span>
        </span>
    );
}
