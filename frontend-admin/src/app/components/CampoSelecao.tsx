import { type SelectHTMLAttributes, useId } from "react";
import { type Control, type FieldPath, type FieldValues, useController } from "react-hook-form";

import styles from "../styles/CampoTexto.module.css";

type PropsCampoSelecao<Dados extends FieldValues> = {
    controle: Control<Dados>;
    nome: FieldPath<Dados>;
    rotulo: string;
    opcoes: { valor: string; rotulo: string }[];
    /** Texto da opção vazia, mostrada enquanto nada foi escolhido. */
    textoVazio?: string;
    /** Deixa escolher a opção vazia, que grava `null`. */
    permitirVazio?: boolean;
} & Pick<SelectHTMLAttributes<HTMLSelectElement>, "autoComplete">;

/** Lista nativa ligada ao React Hook Form; guarda o valor da opção escolhida. */
export default function CampoSelecao<Dados extends FieldValues>({
    controle,
    nome,
    rotulo,
    opcoes,
    textoVazio = "Escolha",
    permitirVazio = false,
    ...propriedades
}: PropsCampoSelecao<Dados>) {
    const { field, fieldState } = useController({ control: controle, name: nome });
    const idCampo = useId();
    const idErro = useId();

    const mensagemErro = fieldState.error?.message;

    return (
        <div className={styles.campo}>
            <label htmlFor={idCampo}>{rotulo}</label>

            <span className={styles.entrada}>
                <select
                    {...propriedades}
                    {...field}
                    value={field.value ?? ""}
                    onChange={(evento) => field.onChange(evento.target.value || (permitirVazio ? null : ""))}
                    id={idCampo}
                    aria-invalid={Boolean(mensagemErro)}
                    aria-describedby={mensagemErro ? idErro : undefined}
                >
                    <option value="" disabled={!permitirVazio}>
                        {textoVazio}
                    </option>
                    {opcoes.map((opcao) => (
                        <option key={opcao.valor} value={opcao.valor}>
                            {opcao.rotulo}
                        </option>
                    ))}
                </select>
            </span>

            {mensagemErro ? (
                <span id={idErro} className={styles.erro}>
                    {mensagemErro}
                </span>
            ) : null}
        </div>
    );
}
