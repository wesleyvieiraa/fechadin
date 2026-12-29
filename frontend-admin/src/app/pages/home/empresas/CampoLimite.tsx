import { type DadosFuncionalidadesEmpresa, type LimiteFuncionalidade, NOMES_FUNCIONALIDADE } from "@fechadin/shared";
import { useId, useState } from "react";
import { type Control, useController } from "react-hook-form";

import campoStyles from "../../../styles/CampoTexto.module.css";
import * as EmpresasUtils from "./EmpresasUtils";

type ModoLimite = "plano" | "sem_limite" | "outro";

type PropsCampoLimite = {
    controle: Control<DadosFuncionalidadesEmpresa>;
    chave: LimiteFuncionalidade;
    nomePlano: string;
    limitePlano: number | null;
};

/** Cota do cliente: a do plano, sem limite ou um número próprio. */
export default function CampoLimite({ controle, chave, nomePlano, limitePlano }: PropsCampoLimite) {
    const { field, fieldState } = useController({ control: controle, name: `limites.${chave}` });
    const { ref, value, onBlur, onChange } = field;
    const [modo, setModo] = useState<ModoLimite>(
        value === undefined ? "plano" : value === null ? "sem_limite" : "outro",
    );
    const idCampo = useId();
    const idErro = useId();
    const nome = NOMES_FUNCIONALIDADE[chave];

    const mudarModo = (novoModo: ModoLimite) => {
        setModo(novoModo);
        onChange(novoModo === "plano" ? undefined : novoModo === "sem_limite" ? null : Number.NaN);
    };

    const mudarNumero = (texto: string) => {
        const digitos = texto.replace(/\D/g, "").slice(0, 7);

        onChange(digitos ? Number(digitos) : Number.NaN);
    };

    return (
        <div className={campoStyles.campo}>
            <label htmlFor={idCampo}>{nome}</label>

            <span className={campoStyles.entrada}>
                <select id={idCampo} value={modo} onChange={(evento) => mudarModo(evento.target.value as ModoLimite)}>
                    <option value="plano">
                        {nomePlano} ({EmpresasUtils.descreverLimiteComPeriodo(chave, limitePlano)})
                    </option>
                    <option value="sem_limite">Sem limite</option>
                    <option value="outro">Outro número</option>
                </select>
            </span>

            {modo === "outro" ? (
                <span className={campoStyles.entrada}>
                    <input
                        ref={ref}
                        inputMode="numeric"
                        autoComplete="off"
                        aria-label={`${nome}: número`}
                        value={value || ""}
                        aria-invalid={Boolean(fieldState.error)}
                        aria-describedby={fieldState.error ? idErro : undefined}
                        onBlur={onBlur}
                        onChange={(evento) => mudarNumero(evento.target.value)}
                    />
                </span>
            ) : null}

            {fieldState.error ? (
                <span id={idErro} className={campoStyles.erro}>
                    {fieldState.error.message}
                </span>
            ) : null}
        </div>
    );
}
