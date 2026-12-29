import { type DadosOrcamento, type EtapaCondicao, formatarCentavos, TipoValorEtapa } from "@fechadin/shared";
import { Trash2 } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";

import CampoNumero from "../../../components/CampoNumero";
import CampoPercentual from "../../../components/CampoPercentual";
import CampoTexto from "../../../components/CampoTexto";
import ValorVivo from "../../../components/ValorVivo";
import styles from "../../../styles/CondicoesPagamento.module.css";

const UNIDADES = [
    { tipo: TipoValorEtapa.PERCENTUAL, simbolo: "%", nome: "em porcentagem" },
    { tipo: TipoValorEtapa.VALOR, simbolo: "R$", nome: "em reais" },
];

type PropsLinhaEtapa = {
    formulario: UseFormReturn<DadosOrcamento>;
    etapa: EtapaCondicao;
    posicao: number;
    /** `null` enquanto não dá para calcular. */
    valorCentavos: number | null;
    /** Sem ela, a etapa é a do restante, que não sai nem muda de cálculo. */
    aoRemover?: () => void;
};

export default function LinhaEtapa({ formulario, etapa, posicao, valorCentavos, aoRemover }: PropsLinhaEtapa) {
    const { control, setValue, clearErrors } = formulario;
    const base = `cobranca.etapas.${posicao}` as const;

    const mudarTipo = (tipo: TipoValorEtapa) => {
        if (tipo !== etapa.tipo) {
            setValue(`${base}.tipo`, tipo, { shouldDirty: true });
            setValue(`${base}.valor`, null, { shouldDirty: true });
            clearErrors(`${base}.valor`);
        }
    };

    return (
        <li className={`${styles.etapa} ds-entrada`}>
            <span className={styles.numero} aria-hidden="true">
                {posicao + 1}
            </span>
            <CampoTexto
                controle={control}
                nome={`${base}.descricao`}
                rotulo="Etapa"
                placeholder="Ex.: na entrega"
                autoComplete="off"
                maxLength={40}
            />

            {aoRemover ? (
                <div className={styles.quanto}>
                    {etapa.tipo === TipoValorEtapa.PERCENTUAL ? (
                        <CampoPercentual
                            key="percentual"
                            controle={control}
                            nome={`${base}.valor`}
                            rotulo="Quanto"
                            placeholder="Ex.: 50"
                        />
                    ) : (
                        <CampoNumero
                            key="valor"
                            controle={control}
                            nome={`${base}.valor`}
                            rotulo="Quanto"
                            formato="moeda"
                            placeholder="R$ 0,00"
                        />
                    )}
                    <div className={styles.unidades} role="group" aria-label={`Como calcular a etapa ${posicao + 1}`}>
                        {UNIDADES.map(({ tipo, simbolo, nome }) => (
                            <button
                                key={tipo}
                                type="button"
                                aria-label={nome}
                                aria-pressed={tipo === etapa.tipo}
                                onClick={() => mudarTipo(tipo)}
                            >
                                {simbolo}
                            </button>
                        ))}
                    </div>
                </div>
            ) : (
                <p className={styles.restante}>O que faltar</p>
            )}

            <strong className={styles.valor}>
                <ValorVivo valor={valorCentavos === null ? "-" : formatarCentavos(valorCentavos)} />
            </strong>
            {aoRemover ? (
                <button
                    type="button"
                    className={styles.remover}
                    aria-label={`Remover etapa ${posicao + 1}`}
                    title="Remover"
                    onClick={aoRemover}
                >
                    <Trash2 size={18} aria-hidden="true" />
                </button>
            ) : null}
        </li>
    );
}
