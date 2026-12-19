import { formatarCentavos } from "@fechadin/shared";
import { useId } from "react";
import { type Control, type FieldPath, type FieldValues, useController } from "react-hook-form";

import styles from "../styles/CampoTexto.module.css";

const FORMATADOR_INTEIRO = new Intl.NumberFormat("pt-BR");

type PropsCampoNumero<Dados extends FieldValues> = {
    controle: Control<Dados>;
    nome: FieldPath<Dados>;
    rotulo: string;
    textoApoio?: string;
    /** `moeda` guarda centavos no formulário e mostra em reais. */
    formato?: "inteiro" | "moeda";
    placeholder?: string;
};

/** Campo numérico com máscara: o formulário guarda o número inteiro, ou `null` com o campo vazio. */
export default function CampoNumero<Dados extends FieldValues>({
    controle,
    nome,
    rotulo,
    textoApoio,
    formato = "inteiro",
    placeholder,
}: PropsCampoNumero<Dados>) {
    const { field, fieldState } = useController({ control: controle, name: nome });
    const { ref, name, onBlur, onChange } = field;
    const idCampo = useId();
    const idApoio = useId();

    const valor: number | null | undefined = field.value;
    const formatar = formato === "moeda" ? formatarCentavos : FORMATADOR_INTEIRO.format;
    const mensagemErro = fieldState.error?.message;
    const possuiApoio = Boolean(mensagemErro ?? textoApoio);

    const mudar = (texto: string) => {
        const digitos = texto.replace(/\D/g, "").slice(0, 12);

        onChange(digitos ? Number(digitos) : null);
    };

    return (
        <div className={styles.campo}>
            <label htmlFor={idCampo}>{rotulo}</label>

            <span className={styles.entrada}>
                <input
                    ref={ref}
                    name={name}
                    id={idCampo}
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={placeholder}
                    value={valor === null || valor === undefined ? "" : formatar(valor)}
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
