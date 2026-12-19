import { type TextareaHTMLAttributes, useId } from "react";
import { type Control, type FieldPath, type FieldValues, useController } from "react-hook-form";

import styles from "../styles/CampoTexto.module.css";

type PropsCampoTextoLongo<Dados extends FieldValues> = {
    controle: Control<Dados>;
    nome: FieldPath<Dados>;
    rotulo: string;
    /** Mostra um indicador discreto no canto do campo, sem bloquear a digitação. */
    ocupado?: boolean;
    aoSair?: () => void;
} & Pick<TextareaHTMLAttributes<HTMLTextAreaElement>, "placeholder" | "maxLength" | "rows">;

/** Campo de texto com várias linhas ligado ao React Hook Form. */
export default function CampoTextoLongo<Dados extends FieldValues>({
    controle,
    nome,
    rotulo,
    rows = 4,
    ocupado = false,
    aoSair,
    ...propriedades
}: PropsCampoTextoLongo<Dados>) {
    const { field, fieldState } = useController({ control: controle, name: nome });
    const idCampo = useId();
    const idErro = useId();

    const mensagemErro = fieldState.error?.message;

    return (
        <div className={styles.campo}>
            <label htmlFor={idCampo}>{rotulo}</label>

            <span className={styles.entrada}>
                <textarea
                    {...propriedades}
                    {...field}
                    value={field.value ?? ""}
                    onBlur={() => {
                        field.onBlur();
                        aoSair?.();
                    }}
                    rows={rows}
                    id={idCampo}
                    aria-busy={ocupado}
                    aria-invalid={Boolean(mensagemErro)}
                    aria-describedby={mensagemErro ? idErro : undefined}
                />
                {ocupado ? <span className={styles.giro} aria-hidden="true" /> : null}
            </span>

            {mensagemErro ? (
                <span id={idErro} className={styles.erro}>
                    {mensagemErro}
                </span>
            ) : null}
        </div>
    );
}
