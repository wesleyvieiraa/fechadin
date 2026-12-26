import { type ConteudoPublico, formatarCentavos, formatarQuantidade, montarTextoPagamento } from "@fechadin/shared";

import ValorItem from "../../components/ValorItem";
import styles from "../../styles/ConteudoOrcamento.module.css";

/** Itens, totais e condições da versão, como o cliente lê no celular. */
export default function ConteudoOrcamento({ conteudo }: { conteudo: ConteudoPublico }) {
    const { itens, subtotal_centavos, desconto_centavos, total_centavos, observacoes } = conteudo;

    return (
        <>
            <section className={`${styles.folha} ds-entrada`} style={{ "--ordem": 1 }}>
                <h2>O que está incluso</h2>
                <ul className={styles.itens}>
                    {itens.map((item, i) => (
                        <li key={i}>
                            <span className={styles.descricao}>
                                <strong>{item.descricao}</strong>
                                <span>
                                    {formatarQuantidade(item.quantidade, item.unidade)} x{" "}
                                    {formatarCentavos(item.valor_unitario_centavos)}
                                </span>
                                {item.desconto_centavos ? (
                                    <span>Desconto de {formatarCentavos(item.desconto_centavos)}</span>
                                ) : null}
                            </span>
                            <ValorItem item={item} />
                        </li>
                    ))}
                </ul>
                <dl className={styles.totais}>
                    {desconto_centavos > 0 ? (
                        <>
                            <div>
                                <dt>Subtotal</dt>
                                <dd>{formatarCentavos(subtotal_centavos)}</dd>
                            </div>
                            <div>
                                <dt>Desconto</dt>
                                <dd>- {formatarCentavos(desconto_centavos)}</dd>
                            </div>
                        </>
                    ) : null}
                    <div className={styles.total}>
                        <dt>Total</dt>
                        <dd>{formatarCentavos(total_centavos)}</dd>
                    </div>
                </dl>
            </section>

            <section className={`${styles.folha} ds-entrada`} style={{ "--ordem": 2 }}>
                <h2>Condições</h2>
                <dl className={styles.condicoes}>
                    <div>
                        <dt>Pagamento</dt>
                        <dd>{montarTextoPagamento(conteudo)}</dd>
                    </div>
                    {observacoes ? (
                        <div>
                            <dt>Observações</dt>
                            <dd>{observacoes}</dd>
                        </div>
                    ) : null}
                </dl>
            </section>
        </>
    );
}
