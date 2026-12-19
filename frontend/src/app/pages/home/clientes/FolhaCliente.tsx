import {
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    type Cliente,
    formatarCentavos,
    formatarDia,
} from "@fechadin/shared";

import styles from "../../../styles/FolhaCliente.module.css";

const montarContatos = ({ telefone, email, documento, endereco }: Cliente) =>
    [
        { rotulo: "Telefone", valor: telefone && aplicarMascaraTelefone(telefone) },
        { rotulo: "E-mail", valor: email },
        { rotulo: "CPF ou CNPJ", valor: documento && aplicarMascaraDocumento(documento) },
        { rotulo: "Endereço da obra", valor: endereco },
    ].filter(({ valor }) => valor);

/** Números do cliente e, abaixo do picote, o contato que está preenchido. */
export default function FolhaCliente({ cliente }: { cliente: Cliente }) {
    const contatos = montarContatos(cliente);

    return (
        <section className={`${styles.folha} ds-entrada`} aria-label="Dados do cliente">
            <dl className={styles.numeros}>
                <div>
                    <dt>Fechado</dt>
                    <dd className={cliente.fechado_centavos > 0 ? styles.dinheiro : undefined}>
                        {formatarCentavos(cliente.fechado_centavos)}
                    </dd>
                </div>
                <div>
                    <dt>Orçamentos</dt>
                    <dd>{cliente.total_orcamentos}</dd>
                </div>
                <div>
                    <dt>Cliente desde</dt>
                    <dd>{formatarDia(cliente.criado_em)}</dd>
                </div>
            </dl>

            {contatos.length > 0 ? (
                <dl className={styles.contatos}>
                    {contatos.map(({ rotulo, valor }) => (
                        <div key={rotulo}>
                            <dt>{rotulo}</dt>
                            <dd>{valor}</dd>
                        </div>
                    ))}
                </dl>
            ) : (
                <p className={styles.semContato}>Sem telefone, e-mail, documento ou endereço. Toque em Editar.</p>
            )}
        </section>
    );
}
