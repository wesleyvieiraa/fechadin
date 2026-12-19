"use client";

import { type ComponentProps, useState } from "react";

import styles from "./Cadastro.module.css";

/** Campo de senha com o botão que mostra ou esconde o que foi digitado. */
export default function CampoSenha(propriedades: Omit<ComponentProps<"input">, "type">) {
    const [visivel, setVisivel] = useState(false);

    return (
        <span className={styles.senha}>
            <input {...propriedades} type={visivel ? "text" : "password"} />
            <button
                type="button"
                aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
                onClick={() => setVisivel(!visivel)}
            >
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
                    <circle cx="12" cy="12" r="3" />
                    {visivel ? <path d="M4 4l16 16" /> : null}
                </svg>
            </button>
        </span>
    );
}
