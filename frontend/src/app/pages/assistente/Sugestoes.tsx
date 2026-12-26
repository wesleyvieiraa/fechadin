import { Check } from "lucide-react";

import styles from "../../styles/Sugestoes.module.css";

type PropsSugestoes<Valor> = {
    rotulo: string;
    opcoes: { valor: Valor; rotulo: string }[];
    aoEscolher: (valor: Valor) => void;
    /** Com ela, cada botão mostra se está marcado e pode haver mais de um. */
    estaMarcada?: (valor: Valor) => boolean;
};

/** Botões que preenchem o campo de cima com valores prontos. */
export default function Sugestoes<Valor>({ rotulo, opcoes, aoEscolher, estaMarcada }: PropsSugestoes<Valor>) {
    return (
        <div className={styles.sugestoes} role="group" aria-label={rotulo}>
            {opcoes.map((opcao) => {
                const marcada = estaMarcada?.(opcao.valor);

                return (
                    <button
                        key={opcao.rotulo}
                        type="button"
                        aria-pressed={marcada}
                        onClick={() => aoEscolher(opcao.valor)}
                    >
                        {marcada ? <Check size={16} aria-hidden="true" /> : null}
                        {opcao.rotulo}
                    </button>
                );
            })}
        </div>
    );
}
