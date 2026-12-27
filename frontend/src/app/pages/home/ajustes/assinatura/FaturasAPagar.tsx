import { type Fatura, formatarCentavos } from "@fechadin/shared";

import Botao from "../../../../components/Botao";
import styles from "../../../../styles/FaturasAPagar.module.css";
import * as AssinaturaUtils from "./AssinaturaUtils";

type PropsFaturasAPagar = { faturas: Fatura[]; agora: Date; aoPagar: (fatura: Fatura) => void };

/** Um quadro por fatura, com o botão que abre o pagamento; sem nenhuma, não aparece. */
export default function FaturasAPagar({ faturas, agora, aoPagar }: PropsFaturasAPagar) {
    return faturas.map((fatura) => (
        <section
            key={fatura.id}
            className={`${styles.fatura} ds-entrada`}
            aria-label={`Fatura em aberto: ${fatura.descricao}`}
        >
            <div className={styles.texto}>
                <span>{fatura.descricao}</span>
                <strong>{formatarCentavos(fatura.valor_centavos)}</strong>
                <span>{AssinaturaUtils.descreverVencimento(fatura.vencimento, agora)}. Pix, cartão ou boleto.</span>
            </div>
            <Botao onClick={() => aoPagar(fatura)}>Pagar agora</Botao>
        </section>
    ));
}
