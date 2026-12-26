import {
    type Assinatura,
    calcularPrecoCiclo,
    CicloAssinatura,
    formatarCentavos,
    listarItensPlano,
    MESES_COBRADOS_ANUAL,
    NOMES_CICLO_ASSINATURA,
    type PlanoPublico,
} from "@fechadin/shared";
import { Check } from "lucide-react";
import { useId, useState } from "react";

import Botao from "../../../../components/Botao";
import styles from "../../../../styles/EscolhaPlanos.module.css";
import * as AssinaturaUtils from "./AssinaturaUtils";
import ModalContratar from "./ModalContratar";
import ModalTrocar from "./ModalTrocar";

type PropsEscolhaPlanos = {
    assinatura: Assinatura;
    planos: PlanoPublico[];
    modo: AssinaturaUtils.ModoEscolha;
    agora: Date;
};

/** Planos pagos em cartões, com o preço do ciclo escolhido. */
export default function EscolhaPlanos({ assinatura, planos, modo, agora }: PropsEscolhaPlanos) {
    const [ciclo, setCiclo] = useState(assinatura.ciclo);
    const [escolhido, setEscolhido] = useState<PlanoPublico | null>(null);
    const grupo = useId();
    const pagos = planos
        .filter(({ preco_centavos }) => preco_centavos > 0)
        .map((plano) =>
            assinatura.preco_personalizado && plano.id === assinatura.plano.id
                ? { ...plano, preco_centavos: assinatura.plano.preco_centavos }
                : plano,
        );
    const trocando = modo === AssinaturaUtils.ModoEscolha.TROCAR;
    const ModalEscolha = trocando ? ModalTrocar : ModalContratar;

    return (
        <section className={`${styles.secao} ds-entrada`} style={{ "--ordem": 2 }}>
            <div className={styles.cabecalho}>
                <h2>{trocando ? "Mudar de plano" : "Escolha um plano"}</h2>

                <fieldset className={styles.ciclos}>
                    <legend>Forma de cobrança</legend>
                    {Object.values(CicloAssinatura).map((opcao) => (
                        <label key={opcao}>
                            <input
                                type="radio"
                                name={grupo}
                                checked={ciclo === opcao}
                                onChange={() => setCiclo(opcao)}
                            />
                            {NOMES_CICLO_ASSINATURA[opcao]}
                        </label>
                    ))}
                </fieldset>
            </div>

            <div className={styles.planos}>
                {pagos.map((plano) => {
                    const marcacao = AssinaturaUtils.descreverEscolhaAtual(
                        assinatura,
                        { plano_id: plano.id, ciclo },
                        agora,
                    );

                    return (
                        <article
                            key={plano.id}
                            className={`${styles.plano} ${marcacao ? styles.atual : ""} ${plano.mais_vendido ? styles.maisVendido : ""}`}
                        >
                            <h3>{plano.nome}</h3>
                            {plano.mais_vendido ? <span className={styles.selo}>Mais vendido</span> : null}
                            <p className={styles.preco}>
                                <strong key={ciclo} className="ds-troca">
                                    {formatarCentavos(calcularPrecoCiclo(plano.preco_centavos, ciclo))}
                                </strong>{" "}
                                {AssinaturaUtils.SUFIXO_CICLO[ciclo]}
                            </p>
                            <p className={styles.economia}>
                                {ciclo === CicloAssinatura.ANUAL
                                    ? `Você paga ${MESES_COBRADOS_ANUAL} meses e usa 12.`
                                    : "Sem fidelidade."}
                            </p>

                            <ul>
                                {listarItensPlano(plano).map((item) => (
                                    <li key={item}>
                                        <Check size={18} aria-hidden="true" />
                                        {item}
                                    </li>
                                ))}
                            </ul>

                            {marcacao ? (
                                <span className={styles.marcacao}>{marcacao}</span>
                            ) : (
                                <Botao
                                    variante={plano.mais_vendido ? "principal" : "secundario"}
                                    aria-label={`${trocando ? "Mudar para" : "Assinar"} o ${plano.nome} ${ciclo}`}
                                    onClick={() => setEscolhido(plano)}
                                >
                                    {trocando ? "Mudar para este" : "Assinar"}
                                </Botao>
                            )}
                        </article>
                    );
                })}
            </div>

            {escolhido ? (
                <ModalEscolha
                    assinatura={assinatura}
                    plano={escolhido}
                    ciclo={ciclo}
                    aoFechar={() => setEscolhido(null)}
                />
            ) : null}
        </section>
    );
}
