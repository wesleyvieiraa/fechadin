import { extrairDigitos, TAMANHO_CODIGO } from "@fechadin/shared";
import { useId } from "react";
import { type Control, type FieldPath, type FieldValues, useController } from "react-hook-form";

import styles from "../styles/CampoCodigo.module.css";
import estilosCampo from "../styles/CampoTexto.module.css";

type PropsCampoCodigo<Dados extends FieldValues> = {
    controle: Control<Dados>;
    nome: FieldPath<Dados>;
    textoApoio?: string;
};

/**
 * Código numérico com um quadrado por dígito. O campo de verdade é um só, transparente, por cima dos quadrados:
 * colar, apagar e o preenchimento automático do celular funcionam como em qualquer campo.
 */
export default function CampoCodigo<Dados extends FieldValues>({
    controle,
    nome,
    textoApoio,
}: PropsCampoCodigo<Dados>) {
    const { field, fieldState } = useController({ control: controle, name: nome });
    const idApoio = useId();

    const valor: string = field.value ?? "";
    const posicaoAtiva = Math.min(valor.length, TAMANHO_CODIGO - 1);
    const mensagemErro = fieldState.error?.message;
    const apoio = mensagemErro ?? textoApoio;

    return (
        <div className={`${estilosCampo.campo} ${styles.campo}`}>
            <span className={styles.codigo}>
                <input
                    {...field}
                    value={valor}
                    onChange={(evento) => field.onChange(extrairDigitos(evento.target.value).slice(0, TAMANHO_CODIGO))}
                    onSelect={({ currentTarget }) => {
                        const fim = currentTarget.value.length;

                        if (currentTarget.selectionStart === currentTarget.selectionEnd) {
                            currentTarget.setSelectionRange(fim, fim);
                        }
                    }}
                    aria-label="Código de 6 dígitos"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    aria-invalid={Boolean(mensagemErro)}
                    aria-describedby={apoio ? idApoio : undefined}
                />

                {Array.from({ length: TAMANHO_CODIGO }, (_, i) => (
                    <span
                        key={i}
                        className={`${styles.quadrado} ${i === posicaoAtiva ? styles.ativo : ""}`}
                        aria-hidden="true"
                    >
                        {valor[i]}
                    </span>
                ))}
            </span>

            {apoio ? (
                <span id={idApoio} className={mensagemErro ? estilosCampo.erro : estilosCampo.apoio}>
                    {apoio}
                </span>
            ) : null}
        </div>
    );
}
