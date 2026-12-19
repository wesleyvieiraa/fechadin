import { CORES_MARCA, escolherCorTexto } from "@fechadin/shared";
import { Ban, Check, Plus } from "lucide-react";
import { useId } from "react";
import { type Control, type FieldPath, type FieldValues, useController } from "react-hook-form";

import styles from "../styles/CampoCor.module.css";

type PropsCampoCor<Dados extends FieldValues> = {
    controle: Control<Dados>;
    nome: FieldPath<Dados>;
    corSugerida?: string | null;
    rotulo?: string;
    /** Cores prontas, sem a sugerida. */
    cores?: readonly { nome: string; valor: string }[];
    /** Acrescenta a opção que guarda `null`, com este nome. */
    rotuloSemCor?: string;
    disabled?: boolean;
};

/** Cores prontas, a cor tirada do logo e o seletor do navegador para qualquer outra; guarda `#rrggbb`. */
export default function CampoCor<Dados extends FieldValues>({
    controle,
    nome,
    corSugerida = null,
    rotulo = "Cor principal",
    cores = CORES_MARCA,
    rotuloSemCor,
    disabled = false,
}: PropsCampoCor<Dados>) {
    const { field, fieldState } = useController({ control: controle, name: nome });
    const idErro = useId();

    const selecionada: string | null | undefined = field.value;
    const opcoes = [
        ...(corSugerida ? [{ nome: "Cor do logo", valor: corSugerida }] : []),
        ...cores.filter(({ valor }) => valor !== corSugerida),
    ];
    const corPropria = selecionada && !opcoes.some(({ valor }) => valor === selecionada) ? selecionada : undefined;

    return (
        <fieldset className={styles.grupo} disabled={disabled} aria-describedby={fieldState.error ? idErro : undefined}>
            <legend>{rotulo}</legend>

            <div className={styles.opcoes}>
                {rotuloSemCor ? (
                    <label className={`${styles.cor} ${styles.semCor}`} title={rotuloSemCor}>
                        <input
                            type="radio"
                            name={field.name}
                            aria-label={rotuloSemCor}
                            checked={selecionada === null}
                            onBlur={field.onBlur}
                            onChange={() => field.onChange(null)}
                        />
                        <Ban size={22} aria-hidden="true" />
                    </label>
                ) : null}
                {opcoes.map((opcao, i) => (
                    <label
                        key={opcao.valor}
                        className={styles.cor}
                        style={{ backgroundColor: opcao.valor, color: escolherCorTexto(opcao.valor) }}
                        title={opcao.nome}
                    >
                        <input
                            ref={i === 0 ? field.ref : undefined}
                            type="radio"
                            name={field.name}
                            aria-label={opcao.nome}
                            checked={opcao.valor === selecionada}
                            onBlur={field.onBlur}
                            onChange={() => field.onChange(opcao.valor)}
                        />
                        {opcao.valor === selecionada ? <Check size={22} strokeWidth={3} aria-hidden="true" /> : null}
                    </label>
                ))}

                <label
                    className={`${styles.cor} ${corPropria ? styles.selecionada : styles.outra}`}
                    style={
                        corPropria ? { backgroundColor: corPropria, color: escolherCorTexto(corPropria) } : undefined
                    }
                    title="Outra cor"
                >
                    <input
                        type="color"
                        aria-label="Escolher outra cor"
                        value={selecionada ?? opcoes[0]!.valor}
                        onChange={(evento) => field.onChange(evento.target.value)}
                    />
                    {corPropria ? (
                        <Check size={22} strokeWidth={3} aria-hidden="true" />
                    ) : (
                        <Plus size={22} aria-hidden="true" />
                    )}
                </label>
            </div>

            {fieldState.error ? (
                <span id={idErro} className={styles.erro}>
                    {fieldState.error.message}
                </span>
            ) : null}

            {corSugerida && corSugerida === selecionada ? (
                <span className={styles.sugestao} role="status">
                    <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                    Tiramos essa cor do seu logo.
                </span>
            ) : null}
        </fieldset>
    );
}
