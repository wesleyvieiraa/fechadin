import { formatarCentavos } from "@fechadin/shared";

import styles from "./Inicio.module.css";

const PEDIDOS = [
    { texto: "Festa da Júlia: decoração 1.800 e buffet pra 80 pessoas a 45", total_centavos: 180_000 + 80 * 4_500 },
    { texto: "Notebook do Paulo: trocar a tela, 620, e limpeza, 120", total_centavos: 62_000 + 12_000 },
    { texto: "Polimento e higienização do Corolla da Marta, 750", total_centavos: 75_000 },
    { texto: "Pintura da sala do Renato, 40 metros a 28", total_centavos: 40 * 2_800 },
];

/** Mensagens de serviços diferentes, cada uma com o total do orçamento. */
export default function ExemplosPedido() {
    return (
        <section className={styles.secao}>
            <div className={styles.cabecalhoSecao}>
                <h2>Se você faz orçamento, serve para você</h2>
                <p>Não tem lista de profissões. Você descreve do seu jeito, e o FechaDin monta.</p>
            </div>

            <ul className={styles.pedidos}>
                {PEDIDOS.map(({ texto, total_centavos }) => (
                    <li key={texto}>
                        <q>{texto}</q>
                        <p>
                            Total do orçamento <strong>{formatarCentavos(total_centavos)}</strong>
                        </p>
                    </li>
                ))}
            </ul>
        </section>
    );
}
