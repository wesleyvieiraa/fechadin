import { type DadosAtendimento, TipoAtendimento } from "@fechadin/shared";
import { useId } from "react";
import { type Control, useController } from "react-hook-form";

import styles from "../../../styles/CampoTipo.module.css";
import { TIPOS } from "./AjudaUtils";

/** Um cartão por tipo de atendimento. */
export default function CampoTipo({ controle }: { controle: Control<DadosAtendimento> }) {
    const { field, fieldState } = useController({ control: controle, name: "tipo" });
    const idErro = useId();

    const mensagemErro = fieldState.error?.message;

    return (
        <fieldset className={styles.campo} aria-describedby={mensagemErro ? idErro : undefined}>
            <legend>Sobre o que é?</legend>

            <div className={styles.opcoes}>
                {Object.values(TipoAtendimento).map((tipo, i) => {
                    const { rotulo, descricao, Icone } = TIPOS[tipo];

                    return (
                        <label key={tipo} className={styles.opcao}>
                            <input
                                ref={i === 0 ? field.ref : undefined}
                                type="radio"
                                name={field.name}
                                value={tipo}
                                checked={field.value === tipo}
                                onChange={() => field.onChange(tipo)}
                                onBlur={field.onBlur}
                            />
                            <Icone size={24} aria-hidden="true" />
                            <span className={styles.texto}>
                                <strong>{rotulo}</strong>
                                <span>{descricao}</span>
                            </span>
                        </label>
                    );
                })}
            </div>

            {mensagemErro ? (
                <span id={idErro} className={styles.erro}>
                    {mensagemErro}
                </span>
            ) : null}
        </fieldset>
    );
}
