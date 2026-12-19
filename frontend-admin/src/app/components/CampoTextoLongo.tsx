import { useId } from "react";
import { type Control, type FieldPath, type FieldValues, useController } from "react-hook-form";

import styles from "../styles/CampoTexto.module.css";

type PropsCampoTextoLongo<Dados extends FieldValues> = {
    controle: Control<Dados>;
    nome: FieldPath<Dados>;
    rotulo: string;
    textoApoio?: string;
    linhas?: number;
    maxLength?: number;
    /** Fonte monoespaçada, para texto técnico como prompts. */
    monoespacado?: boolean;
};

/** Área de texto ligada ao React Hook Form, com o erro do schema embaixo. */
export default function CampoTextoLongo<Dados extends FieldValues>({
    controle,
    nome,
    rotulo,
    textoApoio,
    linhas = 6,
    maxLength,
    monoespacado = false,
}: PropsCampoTextoLongo<Dados>) {
    const { field, fieldState } = useController({ control: controle, name: nome });
    const idCampo = useId();
    const idApoio = useId();

    const mensagemErro = fieldState.error?.message;
    const possuiApoio = Boolean(mensagemErro ?? textoApoio);

    return (
        <div className={styles.campo}>
            <label htmlFor={idCampo}>{rotulo}</label>

            <span className={styles.entrada}>
                <textarea
                    {...field}
                    value={field.value ?? ""}
                    id={idCampo}
                    rows={linhas}
                    maxLength={maxLength}
                    spellCheck={!monoespacado}
                    className={monoespacado ? styles.monoespacado : undefined}
                    aria-invalid={Boolean(mensagemErro)}
                    aria-describedby={possuiApoio ? idApoio : undefined}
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
