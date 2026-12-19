import styles from "../../styles/Sugestoes.module.css";

type PropsSugestoes<Valor> = {
    rotulo: string;
    opcoes: { valor: Valor; rotulo: string }[];
    aoEscolher: (valor: Valor) => void;
};

/** Botões que preenchem o campo de cima com um valor pronto. */
export default function Sugestoes<Valor>({ rotulo, opcoes, aoEscolher }: PropsSugestoes<Valor>) {
    return (
        <div className={styles.sugestoes} role="group" aria-label={rotulo}>
            {opcoes.map((opcao) => (
                <button key={opcao.rotulo} type="button" onClick={() => aoEscolher(opcao.valor)}>
                    {opcao.rotulo}
                </button>
            ))}
        </div>
    );
}
