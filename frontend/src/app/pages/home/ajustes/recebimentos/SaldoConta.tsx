import { formatarCentavos } from "@fechadin/shared";
import { useState } from "react";

import Botao from "../../../../components/Botao";
import styles from "../../../../styles/RecebimentosAjustes.module.css";
import ModalTransferir from "./ModalTransferir";

type PropsSaldoConta = {
    /** `null` quando o provedor não respondeu. */
    saldoCentavos: number | null;
    atualizando: boolean;
    aoAtualizar: () => void;
};

/** Saldo disponível e o botão que abre a transferência. */
export default function SaldoConta({ saldoCentavos, atualizando, aoAtualizar }: PropsSaldoConta) {
    const [transferindo, setTransferindo] = useState(false);

    return (
        <section className={`${styles.saldo} ds-entrada`} aria-label="Saldo">
            {saldoCentavos === null ? (
                <>
                    <p>Não conseguimos ver seu saldo agora. Seu dinheiro continua na conta.</p>
                    <Botao variante="secundario" carregando={atualizando} onClick={aoAtualizar}>
                        Tentar de novo
                    </Botao>
                </>
            ) : (
                <>
                    <div>
                        <span>Disponível para transferir</span>
                        <strong>{formatarCentavos(saldoCentavos)}</strong>
                        <span>
                            {saldoCentavos > 0
                                ? "Pagamentos com cartão entram aqui conforme o prazo do Asaas."
                                : "Quando um cliente pagar pelo link, o valor aparece aqui."}
                        </span>
                    </div>
                    <Botao variante="dinheiro" disabled={saldoCentavos <= 0} onClick={() => setTransferindo(true)}>
                        Transferir
                    </Botao>
                </>
            )}

            {transferindo && saldoCentavos !== null ? (
                <ModalTransferir saldoCentavos={saldoCentavos} aoFechar={() => setTransferindo(false)} />
            ) : null}
        </section>
    );
}
