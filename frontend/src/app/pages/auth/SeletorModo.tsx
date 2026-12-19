import styles from "../../styles/Acesso.module.css";

type PropsSeletorModo<Modo extends string> = {
    rotulo: string;
    modos: readonly { chave: Modo; rotulo: string }[];
    atual: Modo;
    aoMudar: (modo: Modo) => void;
};

export default function SeletorModo<Modo extends string>({ rotulo, modos, atual, aoMudar }: PropsSeletorModo<Modo>) {
    return (
        <div className={styles.modos} role="group" aria-label={rotulo}>
            {modos.map((modo) => (
                <button
                    key={modo.chave}
                    type="button"
                    className={styles.modo}
                    aria-pressed={modo.chave === atual}
                    onClick={() => aoMudar(modo.chave)}
                >
                    {modo.rotulo}
                </button>
            ))}
        </div>
    );
}
