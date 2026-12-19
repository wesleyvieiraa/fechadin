import { type Fatura, formatarCentavos } from "@fechadin/shared";
import { ExternalLink } from "lucide-react";

import LinkBotao from "../../../../components/LinkBotao";
import styles from "../../../../styles/FaturasAPagar.module.css";
import * as AssinaturaUtils from "./AssinaturaUtils";

/** Um quadro por fatura, com o botão que abre a página de pagamento; sem nenhuma, não aparece. */
export default function FaturasAPagar({ faturas, agora }: { faturas: Fatura[]; agora: Date }) {
    return faturas.map(({ id, descricao, valor_centavos, vencimento, url_pagamento }) => (
        <section key={id} className={`${styles.fatura} ds-entrada`} aria-label={`Fatura em aberto: ${descricao}`}>
            <div className={styles.texto}>
                <span>{descricao}</span>
                <strong>{formatarCentavos(valor_centavos)}</strong>
                <span>{AssinaturaUtils.descreverVencimento(vencimento, agora)}. Pix, boleto ou cartão.</span>
            </div>
            <LinkBotao urlExterna={url_pagamento}>
                Pagar agora
                <ExternalLink size={18} aria-hidden="true" />
            </LinkBotao>
        </section>
    ));
}
