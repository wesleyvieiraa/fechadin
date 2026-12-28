import { formatarCentavos, type ItemCatalogo } from "@fechadin/shared";
import { ChevronRight } from "lucide-react";

import styles from "../../../styles/LinhasCatalogo.module.css";
import * as CatalogoUtils from "./CatalogoUtils";

type PropsLinhasCatalogo = { itens: ItemCatalogo[]; aoAbrir: (item: ItemCatalogo) => void };

/** Nome, detalhe e preço de cada item; a linha toda abre a edição. */
export default function LinhasCatalogo({ itens, aoAbrir }: PropsLinhasCatalogo) {
    return (
        <ul className={styles.linhas}>
            {itens.map((item, i) => {
                const detalhe = CatalogoUtils.descreverDetalhe(item);

                return (
                    <li key={item.id} className="ds-entrada" style={{ "--ordem": i }}>
                        <button type="button" className={styles.linha} onClick={() => aoAbrir(item)}>
                            <span className={styles.texto}>
                                <strong>{item.nome}</strong>
                                {detalhe ? <span className={styles.detalhe}>{detalhe}</span> : null}
                            </span>
                            <span className={styles.preco}>{formatarCentavos(item.preco_centavos)}</span>
                            <ChevronRight className={styles.seta} size={20} aria-hidden="true" />
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}
