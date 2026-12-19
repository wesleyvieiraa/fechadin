import { type Control, type FieldPath, type FieldValues, useController } from "react-hook-form";

import styles from "../styles/CampoOpcoes.module.css";

type PropsCampoOpcoes<Dados extends FieldValues> = {
    controle: Control<Dados>;
    nome: FieldPath<Dados>;
    rotulo: string;
    opcoes: { valor: string; rotulo: string }[];
};

/** Grupo de caixas de seleção; o formulário guarda a lista dos valores marcados. */
export default function CampoOpcoes<Dados extends FieldValues>({
    controle,
    nome,
    rotulo,
    opcoes,
}: PropsCampoOpcoes<Dados>) {
    const { field, fieldState } = useController({ control: controle, name: nome });
    const marcados: string[] = field.value ?? [];

    const alternar = (valor: string) => {
        field.onChange(
            marcados.includes(valor) ? marcados.filter((marcado) => marcado !== valor) : [...marcados, valor],
        );
    };

    return (
        <fieldset className={styles.grupo}>
            <legend>{rotulo}</legend>

            <div className={styles.opcoes}>
                {opcoes.map((opcao) => (
                    <label key={opcao.valor} className={styles.opcao}>
                        <input
                            type="checkbox"
                            checked={marcados.includes(opcao.valor)}
                            onBlur={field.onBlur}
                            onChange={() => alternar(opcao.valor)}
                        />
                        {opcao.rotulo}
                    </label>
                ))}
            </div>

            {fieldState.error ? <span className={styles.erro}>{fieldState.error.message}</span> : null}
        </fieldset>
    );
}
