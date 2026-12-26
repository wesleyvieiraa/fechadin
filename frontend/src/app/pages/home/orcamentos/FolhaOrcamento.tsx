import {
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    type ConteudoOrcamento,
    formatarCentavos,
    formatarDia,
    formatarQuantidade,
    montarTextoPagamento,
} from "@fechadin/shared";
import { ChevronRight, Pencil } from "lucide-react";
import { Link } from "react-router";

import LinkBotao from "../../../components/LinkBotao";
import ValorItem from "../../../components/ValorItem";
import styles from "../../../styles/FolhaOrcamento.module.css";

type PropsFolhaOrcamento = {
    conteudo: ConteudoOrcamento;
    /** Com ele, o nome leva ao cadastro. */
    clienteId: string | null;
    /** Sem ela, a folha não mostra o botão de editar. */
    urlEdicao?: string;
};

/** Conteúdo da versão atual para conferência; o visual que o cliente recebe é o do PDF. */
export default function FolhaOrcamento({ conteudo, clienteId, urlEdicao }: PropsFolhaOrcamento) {
    const { cliente, itens } = conteudo;
    const contatoCliente = [
        cliente.telefone && aplicarMascaraTelefone(cliente.telefone),
        cliente.email,
        cliente.documento && aplicarMascaraDocumento(cliente.documento),
    ].filter(Boolean);

    return (
        <article className={`${styles.folha} ds-entrada`}>
            <header className={styles.versao}>
                <span>Versão {conteudo.versao}</span>
                {urlEdicao ? (
                    <LinkBotao variante="texto" para={urlEdicao} className={styles.editar}>
                        <Pencil size={18} aria-hidden="true" />
                        Editar
                    </LinkBotao>
                ) : null}
            </header>

            <section className={styles.cliente}>
                <div>
                    <h2>
                        {clienteId ? (
                            <Link to={`/clientes/${clienteId}`} className={styles.nomeCliente}>
                                {cliente.nome}
                                <ChevronRight size={20} aria-hidden="true" />
                            </Link>
                        ) : (
                            cliente.nome
                        )}
                    </h2>
                    {contatoCliente.map((linha) => (
                        <p key={linha}>{linha}</p>
                    ))}
                </div>
                <dl className={styles.datas}>
                    <div>
                        <dt>Feito em</dt>
                        <dd>{formatarDia(conteudo.emitido_em)}</dd>
                    </div>
                    <div>
                        <dt>Válido até</dt>
                        <dd>{formatarDia(conteudo.valido_ate)}</dd>
                    </div>
                </dl>
            </section>

            <ul className={styles.itens} aria-label="Itens">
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
                {conteudo.desconto_centavos > 0 ? (
                    <>
                        <div>
                            <dt>Subtotal</dt>
                            <dd>{formatarCentavos(conteudo.subtotal_centavos)}</dd>
                        </div>
                        <div>
                            <dt>Desconto</dt>
                            <dd>- {formatarCentavos(conteudo.desconto_centavos)}</dd>
                        </div>
                    </>
                ) : null}
                <div className={styles.total}>
                    <dt>Total</dt>
                    <dd>{formatarCentavos(conteudo.total_centavos)}</dd>
                </div>
            </dl>

            <dl className={styles.condicoes}>
                <div>
                    <dt>Forma de pagamento</dt>
                    <dd>{montarTextoPagamento(conteudo)}</dd>
                </div>
                {conteudo.observacoes ? (
                    <div>
                        <dt>Observações</dt>
                        <dd>{conteudo.observacoes}</dd>
                    </div>
                ) : null}
            </dl>
        </article>
    );
}
