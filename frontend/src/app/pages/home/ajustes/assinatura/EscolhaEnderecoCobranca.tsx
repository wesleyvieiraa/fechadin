import { type Assinatura, type DadosContratacao, type EnderecoCobranca, montarEndereco } from "@fechadin/shared";
import { useState } from "react";
import { useFormContext } from "react-hook-form";

import styles from "../../../../styles/ModalAssinatura.module.css";
import * as AssinaturaUtils from "./AssinaturaUtils";
import CamposEnderecoCobranca from "./CamposEnderecoCobranca";

const OPCOES = [
    { chave: "cadastrado", rotulo: "Usar o cadastrado" },
    { chave: "outro", rotulo: "Informar outro" },
] as const;

type Opcao = (typeof OPCOES)[number]["chave"];

/** Com um endereço completo já cadastrado, deixa usá-lo ou informar outro; senão, mostra só os campos. */
export default function EscolhaEnderecoCobranca({ assinatura }: { assinatura: Assinatura }) {
    const { setValue, clearErrors } = useFormContext<DadosContratacao>();
    const [opcao, setOpcao] = useState<Opcao>("cadastrado");
    const [cadastrado] = useState(() => AssinaturaUtils.obterEnderecoCompleto(assinatura));

    const escolher = (escolhida: Opcao) => {
        if (escolhida === opcao) {
            return;
        }

        const endereco = AssinaturaUtils.montarCamposEndereco(escolhida === "cadastrado" ? cadastrado : null);

        for (const [campo, valor] of Object.entries(endereco)) {
            // Com `undefined`, o React Hook Form volta ao valor inicial em vez de limpar o campo.
            setValue(campo as keyof EnderecoCobranca, valor ?? "");
        }

        clearErrors(Object.keys(endereco) as (keyof EnderecoCobranca)[]);
        setOpcao(escolhida);
    };

    return (
        <fieldset className={styles.endereco}>
            <legend>Endereço de quem paga</legend>
            {cadastrado ? (
                <div className={styles.opcoes} role="group" aria-label="Qual endereço usar">
                    {OPCOES.map(({ chave, rotulo }) => (
                        <button
                            key={chave}
                            type="button"
                            aria-pressed={chave === opcao}
                            onClick={() => escolher(chave)}
                        >
                            {rotulo}
                        </button>
                    ))}
                </div>
            ) : null}
            {cadastrado && opcao === "cadastrado" ? (
                <address className={`${styles.enderecoCadastrado} ds-entrada`}>{montarEndereco(cadastrado)}</address>
            ) : (
                <CamposEnderecoCobranca />
            )}
        </fieldset>
    );
}
