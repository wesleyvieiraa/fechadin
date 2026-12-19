import type { DadosTemplate } from "@fechadin/shared";
import { type ReactNode, useId } from "react";
import { type Control, useController } from "react-hook-form";

import styles from "../../../styles/OpcoesModelo.module.css";

type PropsOpcoesModelo<Nome extends "fonte" | "layout"> = {
    controle: Control<DadosTemplate>;
    nome: Nome;
    rotulo: string;
    opcoes: { valor: DadosTemplate[Nome]; rotulo: string }[];
    disabled: boolean;
    /** Desenho mostrado acima do rótulo de cada opção. */
    desenhar: (valor: DadosTemplate[Nome]) => ReactNode;
};

/** Escolha única em cartões lado a lado, com uma amostra em cada um. */
export default function OpcoesModelo<Nome extends "fonte" | "layout">({
    controle,
    nome,
    rotulo,
    opcoes,
    disabled,
    desenhar,
}: PropsOpcoesModelo<Nome>) {
    const { field } = useController({ control: controle, name: nome as "fonte" | "layout" });
    const grupo = useId();

    return (
        <fieldset className={styles.grupo} disabled={disabled}>
            <legend>{rotulo}</legend>

            <div className={styles.opcoes}>
                {opcoes.map((opcao) => (
                    <label key={opcao.valor} className={styles.opcao}>
                        <input
                            type="radio"
                            name={grupo}
                            checked={field.value === opcao.valor}
                            onBlur={field.onBlur}
                            onChange={() => field.onChange(opcao.valor)}
                        />
                        {desenhar(opcao.valor)}
                        <span>{opcao.rotulo}</span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}
