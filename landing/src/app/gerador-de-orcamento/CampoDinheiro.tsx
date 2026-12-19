"use client";

import { formatarCentavos } from "@fechadin/shared";
import { useId } from "react";
import { type Control, type FieldPath, type FieldValues, useController } from "react-hook-form";

import styles from "./Gerador.module.css";

type PropsCampoDinheiro<Dados extends FieldValues> = {
    controle: Control<Dados>;
    nome: FieldPath<Dados>;
    rotulo: string;
    /** Esconde o rótulo na tela, mantendo-o para leitores de tela. */
    rotuloOculto?: boolean;
};

/** Valor em reais na tela e em centavos no formulário: cada dígito digitado entra pela direita. */
export default function CampoDinheiro<Dados extends FieldValues>({
    controle,
    nome,
    rotulo,
    rotuloOculto = false,
}: PropsCampoDinheiro<Dados>) {
    const { field, fieldState } = useController({ control: controle, name: nome });
    const { ref, name, onBlur, onChange } = field;
    const idCampo = useId();
    const idErro = useId();
    const valor = field.value as number | null | undefined;
    const mensagemErro = fieldState.error?.message;

    return (
        <div className={styles.campo}>
            <label htmlFor={idCampo} className={rotuloOculto ? styles.oculto : undefined}>
                {rotulo}
            </label>
            <input
                ref={ref}
                id={idCampo}
                name={name}
                inputMode="numeric"
                autoComplete="off"
                value={valor === null || valor === undefined ? "" : formatarCentavos(valor)}
                aria-invalid={Boolean(mensagemErro)}
                aria-describedby={mensagemErro ? idErro : undefined}
                onBlur={onBlur}
                onChange={(evento) => {
                    const digitos = evento.target.value.replace(/\D/g, "").slice(0, 12);

                    onChange(digitos ? Number(digitos) : 0);
                }}
            />
            {mensagemErro ? (
                <span id={idErro} className={styles.erro}>
                    {mensagemErro}
                </span>
            ) : null}
        </div>
    );
}
