import { extrairDigitos, TAMANHO_CODIGO } from "@fechadin/shared";
import { useId } from "react";
import { type Control, useController } from "react-hook-form";

import estilosCadastro from "./Cadastro.module.css";
import styles from "./CampoCodigo.module.css";

/**
 * Código com um quadrado por dígito. O campo de verdade é um só, transparente, por cima dos quadrados:
 * colar, apagar e o preenchimento automático do celular funcionam como em qualquer campo.
 */
export default function CampoCodigo({ controle }: { controle: Control<{ codigo: string }> }) {
    const { field, fieldState } = useController({ control: controle, name: "codigo" });
    const idErro = useId();
    const mensagemErro = fieldState.error?.message;
    const posicaoAtiva = Math.min(field.value.length, TAMANHO_CODIGO - 1);

    return (
        <div className={`${estilosCadastro.campo} ${styles.campo}`}>
            <span className={styles.codigo}>
                <input
                    {...field}
                    onChange={(evento) => field.onChange(extrairDigitos(evento.target.value).slice(0, TAMANHO_CODIGO))}
                    onSelect={({ currentTarget }) => {
                        const fim = currentTarget.value.length;

                        if (currentTarget.selectionStart === currentTarget.selectionEnd) {
                            currentTarget.setSelectionRange(fim, fim);
                        }
                    }}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    aria-label="Código de 6 dígitos"
                    aria-invalid={Boolean(mensagemErro)}
                    aria-describedby={mensagemErro ? idErro : undefined}
                />

                {Array.from({ length: TAMANHO_CODIGO }, (_, i) => (
                    <span
                        key={i}
                        className={`${styles.quadrado} ${i === posicaoAtiva ? styles.ativo : ""}`}
                        aria-hidden="true"
                    >
                        {field.value[i]}
                    </span>
                ))}
            </span>
            {mensagemErro ? (
                <span id={idErro} className={estilosCadastro.erro}>
                    {mensagemErro}
                </span>
            ) : null}
        </div>
    );
}
