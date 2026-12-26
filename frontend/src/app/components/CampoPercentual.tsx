import { useId, useState } from "react";
import { type Control, type FieldPath, type FieldValues, useController } from "react-hook-form";

import styles from "../styles/CampoTexto.module.css";

type PropsCampoPercentual<Dados extends FieldValues> = {
    controle: Control<Dados>;
    nome: FieldPath<Dados>;
    rotulo: string;
    textoApoio?: string;
    placeholder?: string;
};

const formatar = (percentual?: number | null) => (percentual ?? "").toString().replace(".", ",");

const converter = (texto: string) => (/\d/.test(texto) ? Number(texto.replace(",", ".")) : null);

/** Só dígitos e uma vírgula, com até 2 casas; o ponto digitado vira vírgula. */
const limpar = (digitado: string): string => {
    const [inteiro = "", ...decimais] = digitado
        .replace(/\./g, ",")
        .replace(/[^\d,]/g, "")
        .split(",");

    return decimais.length > 0 ? `${inteiro.slice(0, 3)},${decimais.join("").slice(0, 2)}` : inteiro.slice(0, 3);
};

/** Percentual com casas decimais: o formulário guarda o número, ou `null` com o campo vazio. */
export default function CampoPercentual<Dados extends FieldValues>({
    controle,
    nome,
    rotulo,
    textoApoio,
    placeholder,
}: PropsCampoPercentual<Dados>) {
    const { field, fieldState } = useController({ control: controle, name: nome });
    const { ref, name, onBlur, onChange } = field;
    const percentual: number | null = field.value ?? null;
    const [digitado, setDigitado] = useState(() => formatar(percentual));
    const idCampo = useId();
    const idApoio = useId();

    // O texto digitado ("3,") só vale enquanto corresponde ao valor, que pode mudar por fora do campo.
    const texto = converter(digitado) === percentual ? digitado : formatar(percentual);
    const mensagemErro = fieldState.error?.message;
    const possuiApoio = Boolean(mensagemErro ?? textoApoio);

    const mudar = (novo: string) => {
        const limpo = limpar(novo);

        setDigitado(limpo);
        onChange(converter(limpo));
    };

    return (
        <div className={styles.campo}>
            <label htmlFor={idCampo}>{rotulo}</label>

            <span className={styles.entrada}>
                <input
                    ref={ref}
                    name={name}
                    id={idCampo}
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder={placeholder}
                    value={texto}
                    aria-invalid={Boolean(mensagemErro)}
                    aria-describedby={possuiApoio ? idApoio : undefined}
                    onBlur={onBlur}
                    onChange={(evento) => mudar(evento.target.value)}
                />
            </span>

            {possuiApoio ? (
                <span id={idApoio} className={mensagemErro ? styles.erro : styles.apoio}>
                    {mensagemErro ?? textoApoio}
                </span>
            ) : null}
        </div>
    );
}
