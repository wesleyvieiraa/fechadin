import type { DadosOrcamento } from "@fechadin/shared";
import { Minus, Plus } from "lucide-react";
import { useId, useState } from "react";
import { type Control, useController } from "react-hook-form";

import styles from "../../../styles/CampoQuantidade.module.css";
import stylesCampo from "../../../styles/CampoTexto.module.css";

type PropsCampoQuantidade = {
    controle: Control<DadosOrcamento>;
    nome: `itens.${number}.quantidade`;
    rotulo: string;
};

const formatar = (quantidade?: number | null) => (quantidade ?? "").toString().replace(".", ",");

/** Só dígitos e uma vírgula, com até 3 casas; o ponto digitado vira vírgula. */
const limpar = (digitado: string): string => {
    const [inteiro = "", ...decimais] = digitado
        .replace(/\./g, ",")
        .replace(/[^\d,]/g, "")
        .split(",");

    return decimais.length > 0 ? `${inteiro.slice(0, 7)},${decimais.join("").slice(0, 3)}` : inteiro.slice(0, 7);
};

/** Quantidade com casas decimais: a tela guarda o texto ("3,") e o formulário, o número, ou `null` sem dígitos. */
export default function CampoQuantidade({ controle, nome, rotulo }: PropsCampoQuantidade) {
    const { field, fieldState } = useController({ control: controle, name: nome });
    const { ref, name, value: quantidade, onBlur, onChange } = field;
    const [texto, setTexto] = useState(() => formatar(quantidade));
    const idCampo = useId();
    const idErro = useId();

    const mensagemErro = fieldState.error?.message;

    const mudar = (digitado: string) => {
        const novoTexto = limpar(digitado);

        setTexto(novoTexto);
        onChange(/\d/.test(novoTexto) ? Number(novoTexto.replace(",", ".")) : null);
    };

    /** Arredonda em 3 casas para a soma não mostrar o erro do ponto flutuante. */
    const somar = (passo: number) => mudar(formatar(Number(((quantidade ?? 0) + passo).toFixed(3))));

    return (
        <div className={stylesCampo.campo}>
            <label htmlFor={idCampo}>{rotulo}</label>

            <span className={styles.contador}>
                <button
                    type="button"
                    aria-label="Diminuir quantidade"
                    disabled={!quantidade || quantidade <= 1}
                    onClick={() => somar(-1)}
                >
                    <Minus size={18} strokeWidth={2.5} aria-hidden="true" />
                </button>
                <input
                    ref={ref}
                    name={name}
                    id={idCampo}
                    inputMode="decimal"
                    autoComplete="off"
                    value={texto}
                    aria-invalid={Boolean(mensagemErro)}
                    aria-describedby={mensagemErro ? idErro : undefined}
                    onBlur={onBlur}
                    onChange={(evento) => mudar(evento.target.value)}
                />
                <button type="button" aria-label="Aumentar quantidade" onClick={() => somar(1)}>
                    <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
                </button>
            </span>

            {mensagemErro ? (
                <span id={idErro} className={stylesCampo.erro}>
                    {mensagemErro}
                </span>
            ) : null}
        </div>
    );
}
