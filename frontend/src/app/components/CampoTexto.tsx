import { Eye, EyeOff } from "lucide-react";
import { type InputHTMLAttributes, useId, useState } from "react";
import { type Control, type FieldPath, type FieldValues, useController } from "react-hook-form";

import styles from "../styles/CampoTexto.module.css";

type PropsCampoTexto<Dados extends FieldValues> = {
    controle: Control<Dados>;
    nome: FieldPath<Dados>;
    rotulo: string;
    textoApoio?: string;
    /** Máscara aplicada a cada mudança; o formulário guarda o texto já formatado. */
    formatar?: (texto: string) => string;
    tipo?: "text" | "email" | "password" | "tel" | "date";
    /** Mostra um indicador discreto no canto do campo, sem bloquear a digitação. */
    ocupado?: boolean;
    aoMudar?: (texto: string) => void;
    aoSair?: () => void;
} & Pick<InputHTMLAttributes<HTMLInputElement>, "placeholder" | "autoComplete" | "inputMode" | "maxLength">;

/** Campo de texto ligado ao React Hook Form; mostra o erro do schema e, em senha, o botão de exibir. */
export default function CampoTexto<Dados extends FieldValues>({
    controle,
    nome,
    rotulo,
    textoApoio,
    tipo = "text",
    formatar,
    ocupado = false,
    aoMudar,
    aoSair,
    ...propriedades
}: PropsCampoTexto<Dados>) {
    const { field, fieldState } = useController({ control: controle, name: nome });
    const [senhaVisivel, setSenhaVisivel] = useState(false);
    const idCampo = useId();
    const idApoio = useId();

    const mudar = (digitado: string) => {
        const texto = formatar ? formatar(digitado) : digitado;

        field.onChange(texto);
        aoMudar?.(texto);
    };

    const mensagemErro = fieldState.error?.message;
    const possuiApoio = Boolean(mensagemErro ?? textoApoio);

    return (
        <div className={styles.campo}>
            <label htmlFor={idCampo}>{rotulo}</label>

            <span className={styles.entrada}>
                <input
                    {...propriedades}
                    {...field}
                    value={field.value ?? ""}
                    onChange={(evento) => mudar(evento.target.value)}
                    onBlur={() => {
                        field.onBlur();
                        aoSair?.();
                    }}
                    id={idCampo}
                    type={senhaVisivel ? "text" : tipo}
                    aria-busy={ocupado}
                    aria-invalid={Boolean(mensagemErro)}
                    aria-describedby={possuiApoio ? idApoio : undefined}
                />

                {tipo === "password" ? (
                    <button
                        type="button"
                        className={styles.mostrarSenha}
                        aria-label={senhaVisivel ? "Ocultar senha" : "Mostrar senha"}
                        onClick={() => setSenhaVisivel(!senhaVisivel)}
                    >
                        {senhaVisivel ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
                    </button>
                ) : null}
                {ocupado ? <span className={styles.giro} aria-hidden="true" /> : null}
            </span>

            {possuiApoio ? (
                <span id={idApoio} className={mensagemErro ? styles.erro : styles.apoio}>
                    {mensagemErro ?? textoApoio}
                </span>
            ) : null}
        </div>
    );
}
