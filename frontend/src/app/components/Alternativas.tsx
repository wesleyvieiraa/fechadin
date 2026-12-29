import type { LucideIcon } from "lucide-react";
import { type ReactNode, useId } from "react";

import styles from "../styles/Alternativas.module.css";

type Alternativa<Valor extends string> = {
    valor: Valor;
    rotulo: string;
    apoio?: string;
    Icone?: LucideIcon;
    /** Fica à direita do rótulo, como um valor em dinheiro. */
    lateral?: ReactNode;
};

type PropsAlternativas<Valor extends string> = {
    rotulo: string;
    alternativas: Alternativa<Valor>[];
    escolhida: Valor | null;
    /** Uma embaixo da outra em qualquer largura. */
    empilhadas?: boolean;
    disabled?: boolean;
    aoEscolher: (valor: Valor) => void;
};

/** Escolha de uma opção em cartões, com a explicação de cada uma. */
export default function Alternativas<Valor extends string>({
    rotulo,
    alternativas,
    escolhida,
    empilhadas = false,
    disabled = false,
    aoEscolher,
}: PropsAlternativas<Valor>) {
    const nome = useId();

    return (
        <fieldset className={styles.campo} disabled={disabled}>
            <legend>{rotulo}</legend>

            <div className={`${styles.opcoes} ${empilhadas ? "" : styles.ladoALado}`}>
                {alternativas.map(({ valor, rotulo: texto, apoio, Icone, lateral }) => (
                    <label key={valor} className={styles.opcao}>
                        <input
                            type="radio"
                            name={nome}
                            checked={valor === escolhida}
                            onChange={() => aoEscolher(valor)}
                        />
                        {Icone ? <Icone size={22} aria-hidden="true" /> : null}
                        <span className={styles.texto}>
                            <strong>{texto}</strong>
                            {apoio ? <span>{apoio}</span> : null}
                        </span>
                        {lateral ? <span className={styles.lateral}>{lateral}</span> : null}
                    </label>
                ))}
            </div>
        </fieldset>
    );
}
