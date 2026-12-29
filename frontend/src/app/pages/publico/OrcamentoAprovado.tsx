import { formatarDia } from "@fechadin/shared";
import { useEffect, useRef } from "react";

import styles from "../../styles/OrcamentoAprovado.module.css";

type PropsOrcamentoAprovado = {
    aprovacao: { nome: string; aprovado_em: string } | null;
    empresaNome: string;
    pago: boolean;
    /** O pagamento aparece logo abaixo. */
    comPagamento: boolean;
    /** Rola até o comprovante; desligado quando a página já abre aprovada. */
    rolarAteAqui: boolean;
};

/** Comprovante da aprovação, com o carimbo. */
export default function OrcamentoAprovado({
    aprovacao,
    empresaNome,
    pago,
    comPagamento,
    rolarAteAqui,
}: PropsOrcamentoAprovado) {
    const referencia = useRef<HTMLElement>(null);

    useEffect(() => {
        if (rolarAteAqui) {
            referencia.current?.scrollIntoView({ block: "nearest" });
        }
    }, [rolarAteAqui]);

    return (
        <section ref={referencia} className={`${styles.aprovado} ds-entrada`} role="status">
            <span className={styles.carimbo}>{pago ? "Pago" : "Aprovado"}</span>
            <h2>Tudo certo</h2>
            {aprovacao ? (
                <p>
                    <strong>{aprovacao.nome}</strong> aprovou em {formatarDia(aprovacao.aprovado_em)}.
                </p>
            ) : null}
            {comPagamento ? null : <p>{empresaNome} já recebeu o aviso e vai combinar os próximos passos com você.</p>}
        </section>
    );
}
