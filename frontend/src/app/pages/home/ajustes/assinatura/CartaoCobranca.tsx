import type { Assinatura } from "@fechadin/shared";
import { CreditCard } from "lucide-react";
import { useState } from "react";

import Aviso from "../../../../components/Aviso";
import Botao from "../../../../components/Botao";
import { useRemoverCartao } from "../../../../queries/assinatura.queries";
import styles from "../../../../styles/CartaoCobranca.module.css";
import { extrairMensagemErro } from "../../../../utils/alerts";
import * as AssinaturaUtils from "./AssinaturaUtils";
import ModalCartao from "./ModalCartao";

/** Cartão que paga as próximas faturas, com a troca e a remoção. */
export default function CartaoCobranca({ assinatura, agora }: { assinatura: Assinatura; agora: Date }) {
    const remover = useRemoverCartao();
    const [editando, setEditando] = useState(false);
    const { cartao } = assinatura;
    const faturaVencendo = AssinaturaUtils.temFaturaVencendo(assinatura, agora);

    return (
        <div className={styles.cobranca}>
            <CreditCard size={22} aria-hidden="true" />
            <p>
                {cartao ? (
                    <>
                        As próximas faturas saem no <strong>{AssinaturaUtils.descreverCartao(cartao)}</strong>.
                    </>
                ) : faturaVencendo ? (
                    "Pague a fatura em aberto com cartão, e ele fica salvo para as próximas."
                ) : (
                    "Você paga cada fatura quando ela chega."
                )}
            </p>
            <div className={styles.acoes}>
                {faturaVencendo ? null : (
                    <Botao variante="texto" disabled={remover.isPending} onClick={() => setEditando(true)}>
                        {cartao ? "Trocar" : "Pagar sempre no cartão"}
                    </Botao>
                )}
                {cartao ? (
                    <Botao variante="texto" carregando={remover.isPending} onClick={() => remover.mutate(undefined)}>
                        Remover
                    </Botao>
                ) : null}
            </div>
            {remover.isError ? <Aviso variante="erro">{extrairMensagemErro(remover.error)}</Aviso> : null}
            {editando ? <ModalCartao assinatura={assinatura} aoFechar={() => setEditando(false)} /> : null}
        </div>
    );
}
