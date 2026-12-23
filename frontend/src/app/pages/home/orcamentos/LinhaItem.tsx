import { type DadosOrcamento, formatarCentavos } from "@fechadin/shared";
import { type Control, useWatch } from "react-hook-form";

import Botao from "../../../components/Botao";
import CampoNumero from "../../../components/CampoNumero";
import CampoTexto from "../../../components/CampoTexto";
import CampoTextoLongo from "../../../components/CampoTextoLongo";
import ValorVivo from "../../../components/ValorVivo";
import styles from "../../../styles/ItensOrcamento.module.css";
import CampoQuantidade from "./CampoQuantidade";
import * as OrcamentosUtils from "./OrcamentosUtils";

type PropsLinhaItem = {
    controle: Control<DadosOrcamento>;
    posicao: number;
    /** Sem ela, o item não mostra o botão de remover. */
    aoRemover?: () => void;
};

export default function LinhaItem({ controle, posicao, aoRemover }: PropsLinhaItem) {
    const item = useWatch({ control: controle, name: `itens.${posicao}` });

    return (
        <fieldset className={`${styles.item} ds-entrada`}>
            <legend>Item {posicao + 1}</legend>

            <div className={styles.descricao}>
                <CampoTextoLongo
                    controle={controle}
                    nome={`itens.${posicao}.descricao`}
                    rotulo="Descrição"
                    placeholder="Ex.: pintura de parede interna, duas demãos"
                    rows={2}
                />
            </div>
            <CampoQuantidade controle={controle} nome={`itens.${posicao}.quantidade`} rotulo="Quantidade" />
            <CampoTexto
                controle={controle}
                nome={`itens.${posicao}.unidade`}
                rotulo="Unidade (opcional)"
                placeholder="un, m², h"
                autoComplete="off"
                maxLength={10}
            />
            <div className={styles.valor}>
                <CampoNumero
                    controle={controle}
                    nome={`itens.${posicao}.valor_unitario_centavos`}
                    rotulo="Valor unitário"
                    formato="moeda"
                    placeholder="R$ 0,00"
                />
            </div>
            <div className={styles.valor}>
                <CampoNumero
                    controle={controle}
                    nome={`itens.${posicao}.desconto_centavos`}
                    rotulo="Desconto (opcional)"
                    formato="moeda"
                    placeholder="R$ 0,00"
                />
            </div>

            <div className={styles.rodape}>
                {aoRemover ? (
                    <Botao
                        variante="texto"
                        className={styles.remover}
                        aria-label={`Remover item ${posicao + 1}`}
                        onClick={aoRemover}
                    >
                        Remover
                    </Botao>
                ) : null}
                <span className={styles.subtotal}>
                    Total do item{" "}
                    <strong>
                        <ValorVivo valor={formatarCentavos(item ? OrcamentosUtils.calcularParcial(item) : 0)} />
                    </strong>
                </span>
            </div>
        </fieldset>
    );
}
