import { useId, useState } from "react";
import { type Control, type FieldPath, type FieldValues, useController } from "react-hook-form";

import styles from "../styles/CampoTexto.module.css";

type PropsCampoDecimal<Dados extends FieldValues> = {
    controle: Control<Dados>;
    nome: FieldPath<Dados>;
    rotulo: string;
    textoApoio?: string;
    /** Máximo de casas depois da vírgula. */
    casas?: number;
    /** Texto fixo antes do valor, como "US$". */
    prefixo?: string;
    placeholder?: string;
};

const formatar = (valor: number | null | undefined, casas: number) => {
    if (valor === null || valor === undefined) {
        return "";
    }

    return valor.toLocaleString("pt-BR", { maximumFractionDigits: casas, useGrouping: false });
};

const interpretar = (texto: string): number | null => (texto ? Number(texto.replace(",", ".")) : null);

/** Número com vírgula decimal: o formulário guarda o `number`, ou `null` com o campo vazio. */
export default function CampoDecimal<Dados extends FieldValues>({
    controle,
    nome,
    rotulo,
    textoApoio,
    casas = 4,
    prefixo,
    placeholder,
}: PropsCampoDecimal<Dados>) {
    const { field, fieldState } = useController({ control: controle, name: nome });
    const { ref, name, onBlur, onChange } = field;
    const valor: number | null | undefined = field.value;
    const [texto, setTexto] = useState(() => formatar(valor, casas));
    const [valorAnterior, setValorAnterior] = useState(valor);
    const idCampo = useId();
    const idApoio = useId();

    // Acompanha o valor quando ele muda por fora do campo (reset do formulário).
    if (valor !== valorAnterior) {
        setValorAnterior(valor);

        if (interpretar(texto) !== (valor ?? null)) {
            setTexto(formatar(valor, casas));
        }
    }

    const mensagemErro = fieldState.error?.message;
    const possuiApoio = Boolean(mensagemErro ?? textoApoio);

    const mudar = (digitado: string) => {
        const [inteiro = "", ...resto] = digitado
            .replace(/\./g, ",")
            .replace(/[^\d,]/g, "")
            .split(",");
        const decimais = resto.join("").slice(0, casas);
        const limpo = resto.length > 0 && casas > 0 ? `${inteiro.slice(0, 9)},${decimais}` : inteiro.slice(0, 9);

        setTexto(limpo);
        onChange(interpretar(limpo === "," ? "" : limpo));
    };

    return (
        <div className={styles.campo}>
            <label htmlFor={idCampo}>{rotulo}</label>

            <span className={styles.entrada}>
                {prefixo ? (
                    <span className={styles.prefixo} aria-hidden="true">
                        {prefixo}
                    </span>
                ) : null}
                <input
                    ref={ref}
                    name={name}
                    id={idCampo}
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder={placeholder}
                    className={prefixo ? styles.comPrefixo : undefined}
                    value={texto}
                    aria-invalid={Boolean(mensagemErro)}
                    aria-describedby={possuiApoio ? idApoio : undefined}
                    onBlur={() => {
                        setTexto(formatar(valor, casas));
                        onBlur();
                    }}
                    onChange={(evento) => mudar(evento.target.value)}
                />
            </span>

            {possuiApoio ? (
                <span id={idApoio} className={mensagemErro ? styles.erro : styles.apoio}>
                    {mensagemErro ?? textoApoio}
                </span>
            ) : null}
        </div>
    );
}
