import type { Assinatura } from "@fechadin/shared";

import ConfirmacaoTroca, { type PropsTroca } from "./ConfirmacaoTroca";
import TrocaSimulada from "./TrocaSimulada";

type PropsModalTrocar = PropsTroca & { assinatura: Assinatura };

/** Escolher o plano em uso desfaz a troca marcada; qualquer outro mostra o custo antes de confirmar. */
export default function ModalTrocar({ assinatura, ...troca }: PropsModalTrocar) {
    const { plano, ciclo } = troca;

    return assinatura.plano.id === plano.id && assinatura.ciclo === ciclo ? (
        <ConfirmacaoTroca {...troca} titulo={`Ficar no ${plano.nome}?`} acao="Ficar no plano atual" pronto>
            <p>A mudança marcada é desfeita, e o plano atual continua sendo cobrado.</p>
        </ConfirmacaoTroca>
    ) : (
        <TrocaSimulada {...troca} />
    );
}
