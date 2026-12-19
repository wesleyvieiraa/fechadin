import { formatarCentavos, formatarNumeroOrcamento, type ResumoOrcamento } from "@fechadin/shared";
import { Link } from "react-router";

import styles from "../styles/TabelaOrcamentos.module.css";
import { STATUS_ORCAMENTO } from "../utils/Types";
import * as Utils from "../utils/Utils";
import Carimbo from "./Carimbo";

/** "Pintura de parede e mais 2 itens". */
const descreverItens = ({ descricao, total_itens }: ResumoOrcamento): string => {
    const demais = total_itens - 1;

    return demais > 0 ? `${descricao} e mais ${demais} ${demais === 1 ? "item" : "itens"}` : descricao;
};

type PropsCartaoOrcamento = { orcamento: ResumoOrcamento; semCliente?: boolean };

/** Linha de `TabelaOrcamentos`; leva ao detalhe. */
export default function CartaoOrcamento({ orcamento, semCliente = false }: PropsCartaoOrcamento) {
    const { rotulo, variante, fechado } = STATUS_ORCAMENTO[orcamento.status];

    return (
        <Link to={`/orcamentos/${orcamento.id}`} className={styles.cartao}>
            <span className={styles.numero}>{formatarNumeroOrcamento(orcamento.numero)}</span>
            <span className={`${styles.valor} ${fechado ? styles.fechado : ""}`}>
                {formatarCentavos(orcamento.total_centavos)}
            </span>
            <span className={styles.servico}>
                <strong>{descreverItens(orcamento)}</strong>
                {semCliente ? null : <span>{orcamento.cliente_nome}</span>}
            </span>
            <span className={styles.status}>
                <Carimbo rotulo={rotulo} variante={variante} />
            </span>
            <span className={styles.data}>{Utils.formatarMomento(orcamento.criado_em)}</span>
        </Link>
    );
}
