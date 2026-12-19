import type { DadosTemplate } from "@fechadin/shared";
import { type Control, useController } from "react-hook-form";

import styles from "../../../styles/CamposVisiveis.module.css";
import * as AjustesUtils from "./AjustesUtils";

type PropsCamposVisiveis = {
    controle: Control<DadosTemplate>;
    disabled: boolean;
};

/** Uma chave de ligar e desligar para cada parte opcional do PDF. */
export default function CamposVisiveis({ controle, disabled }: PropsCamposVisiveis) {
    const { field } = useController({ control: controle, name: "campos_visiveis" });

    return (
        <fieldset className={styles.grupo} disabled={disabled}>
            <legend>O que aparece no PDF</legend>

            {AjustesUtils.CAMPOS.map(({ valor, rotulo }) => (
                <label key={valor} className={styles.campo}>
                    <span>{rotulo}</span>
                    <input
                        type="checkbox"
                        role="switch"
                        checked={field.value.includes(valor)}
                        onBlur={field.onBlur}
                        onChange={() => field.onChange(AjustesUtils.alternarCampo(field.value, valor))}
                    />
                </label>
            ))}
        </fieldset>
    );
}
