import type { DadosItemOrcamento } from "@fechadin/shared";
import Link from "next/link";

import estilosChamada from "../_componentes/Chamada.module.css";
import ExemploPedido from "../_componentes/ExemploPedido";
import styles from "./Inicio.module.css";

const ITENS_EXEMPLO: DadosItemOrcamento[] = [
    { descricao: "Pintura, 85 m²", quantidade: 85, unidade: "m²", valor_unitario_centavos: 2_800 },
    { descricao: "Material", quantidade: 1, unidade: "", valor_unitario_centavos: 64_000 },
];

export default function Abertura() {
    return (
        <section className={styles.abertura}>
            <div className={styles.conteudoAbertura}>
                <div className={styles.textoAbertura}>
                    <h1>Mande no WhatsApp. Feche pelo link.</h1>
                    <p>
                        Escreva, grave um áudio ou mande uma foto do serviço. O FechaDin monta o orçamento com a sua
                        marca, seu cliente aprova pelo link e o dinheiro vai direto para você. Para qualquer serviço que
                        precise de orçamento.
                    </p>
                    <div className={styles.acaoAbertura}>
                        <Link href="/cadastro/" className={estilosChamada.chamada}>
                            Começar grátis
                        </Link>
                        <span>Sem cartão de crédito.</span>
                    </div>
                </div>

                <ExemploPedido
                    pedido="Orçamento pra Ana Paula: pintura da sala e dois quartos, 85 metros a 28 reais. Material 640."
                    itens={ITENS_EXEMPLO}
                />
            </div>
        </section>
    );
}
