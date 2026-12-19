import styles from "../styles/FiltroSituacao.module.css";

export type OpcaoSituacao<Situacao extends string> = {
    valor: Situacao;
    rotulo: string;
};

type PropsFiltroSituacao<Situacao extends string> = {
    rotulo: string;
    opcoes: OpcaoSituacao<Situacao>[];
    valor: Situacao;
    /** Quantos registros há em cada opção; sem ela, só os rótulos. */
    contagens?: Record<Situacao, number>;
    aoMudar: (valor: Situacao) => void;
};

const FORMATO_INTEIRO = new Intl.NumberFormat("pt-BR");

/** Botões de filtro em pílula, um ativo por vez, com a contagem de cada um. */
export default function FiltroSituacao<Situacao extends string>({
    rotulo,
    opcoes,
    valor,
    contagens,
    aoMudar,
}: PropsFiltroSituacao<Situacao>) {
    return (
        <div className={styles.filtros} role="group" aria-label={rotulo}>
            {opcoes.map((opcao) => (
                <button
                    key={opcao.valor}
                    type="button"
                    className={styles.filtro}
                    aria-pressed={opcao.valor === valor}
                    onClick={() => aoMudar(opcao.valor)}
                >
                    {opcao.rotulo}
                    {contagens ? (
                        <span className={styles.contagem}>{FORMATO_INTEIRO.format(contagens[opcao.valor])}</span>
                    ) : null}
                </button>
            ))}
        </div>
    );
}
