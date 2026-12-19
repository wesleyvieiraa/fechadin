import { calcularTotalItem, type DadosItemOrcamento, formatarCentavos, formatarQuantidade } from "@fechadin/shared";

import styles from "./ExemploPedido.module.css";

type PropsExemploPedido = {
    pedido: string;
    itens: DadosItemOrcamento[];
    /** Mostra a quantidade e o valor unitário embaixo de cada item. */
    detalhado?: boolean;
};

/** Mensagem do WhatsApp e o talão que sai dela, com o total calculado dos itens. */
export default function ExemploPedido({ pedido, itens, detalhado = false }: PropsExemploPedido) {
    const totalCentavos = itens.reduce((soma, item) => soma + calcularTotalItem(item), 0);

    return (
        <figure className={styles.exemplo}>
            <p className={styles.balao}>{pedido}</p>

            <div className={styles.talao}>
                <div className={styles.topoTalao}>
                    <strong>Orçamento</strong>
                    <span className={styles.numero}>Nº 0123</span>
                </div>
                <dl className={styles.itens}>
                    {itens.map((item) => (
                        <div key={item.descricao}>
                            <dt>
                                {item.descricao}
                                {detalhado ? (
                                    <small>
                                        {formatarQuantidade(item.quantidade, item.unidade)} x{" "}
                                        {formatarCentavos(item.valor_unitario_centavos)}
                                    </small>
                                ) : null}
                            </dt>
                            <dd>{formatarCentavos(calcularTotalItem(item))}</dd>
                        </div>
                    ))}
                    <div className={styles.total}>
                        <dt>Total</dt>
                        <dd>{formatarCentavos(totalCentavos)}</dd>
                    </div>
                </dl>
                <span className={styles.carimbo}>Aprovado</span>
            </div>

            <figcaption>Exemplo de pedido e do orçamento que sai dele.</figcaption>
        </figure>
    );
}
