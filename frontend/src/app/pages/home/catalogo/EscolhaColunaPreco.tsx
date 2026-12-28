import { formatarCentavos, type LeituraTabela } from "@fechadin/shared";
import { useId } from "react";

import styles from "../../../styles/EscolhaColunaPreco.module.css";
import * as ImportacaoUtils from "./ImportacaoUtils";

type PropsEscolhaColunaPreco = {
    leitura: LeituraTabela;
    valor: number | null;
    aoMudar: (coluna: number) => void;
};

/** Uma opção por preço da tabela, com um item de exemplo. */
export default function EscolhaColunaPreco({ leitura, valor, aoMudar }: PropsEscolhaColunaPreco) {
    const nomeGrupo = useId();

    return (
        <fieldset className={`${styles.campo} ds-entrada`}>
            <legend>Sua tabela tem mais de um preço. Qual vai para o catálogo?</legend>

            <div className={styles.opcoes}>
                {leitura.colunas_preco.map((rotulo, i) => {
                    const exemplo = ImportacaoUtils.buscarExemplo(leitura, i);

                    return (
                        <label key={rotulo} className={styles.opcao}>
                            <input type="radio" name={nomeGrupo} checked={valor === i} onChange={() => aoMudar(i)} />
                            <strong>{rotulo}</strong>
                            {exemplo ? (
                                <span>
                                    {exemplo.nome}: {formatarCentavos(exemplo.preco_centavos)}
                                </span>
                            ) : null}
                        </label>
                    );
                })}
            </div>
        </fieldset>
    );
}
