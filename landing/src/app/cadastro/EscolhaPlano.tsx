import { formatarCentavos, listarItensPlano, type OpcoesCadastro } from "@fechadin/shared";
import type { UseFormRegisterReturn } from "react-hook-form";

import styles from "./Cadastro.module.css";

type PropsEscolhaPlano = {
    opcoes: OpcoesCadastro;
    registro: UseFormRegisterReturn;
    mensagemErro?: string;
};

export default function EscolhaPlano({ opcoes, registro, mensagemErro }: PropsEscolhaPlano) {
    const textoTeste = `${opcoes.dias_teste} ${opcoes.dias_teste === 1 ? "dia" : "dias"} de teste`;

    return (
        <fieldset className={styles.planos}>
            <legend>Plano</legend>

            {opcoes.planos.map((plano) => (
                <label key={plano.id} className={styles.plano}>
                    <input type="radio" value={plano.id} {...registro} />
                    <span className={styles.textoPlano}>
                        <span className={styles.linhaPlano}>
                            <span className={styles.nomePlano}>
                                <b>{plano.nome}</b>
                                {plano.mais_vendido ? <span className={styles.selo}>Mais vendido</span> : null}
                            </span>
                            {plano.preco_centavos > 0 ? (
                                <span>{formatarCentavos(plano.preco_centavos)}/mês</span>
                            ) : null}
                        </span>
                        {plano.preco_centavos > 0 ? <span className={styles.teste}>{textoTeste}</span> : null}
                        <span className={styles.apoio}>{listarItensPlano(plano).join(", ")}</span>
                    </span>
                </label>
            ))}

            {mensagemErro ? (
                <span className={styles.erro} role="alert">
                    {mensagemErro}
                </span>
            ) : null}
        </fieldset>
    );
}
