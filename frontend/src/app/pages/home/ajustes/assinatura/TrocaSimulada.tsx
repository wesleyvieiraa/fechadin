import { formatarCentavos } from "@fechadin/shared";

import Aviso from "../../../../components/Aviso";
import Carregando from "../../../../components/Carregando";
import { useSimulacaoTroca } from "../../../../queries/assinatura.queries";
import styles from "../../../../styles/ModalAssinatura.module.css";
import { extrairMensagemErro } from "../../../../utils/alerts";
import * as AssinaturaUtils from "./AssinaturaUtils";
import ConfirmacaoTroca, { type PropsTroca } from "./ConfirmacaoTroca";

/** Troca com o valor e as datas calculados pela API. */
export default function TrocaSimulada(props: PropsTroca) {
    const { plano, ciclo } = props;
    const simulacao = useSimulacaoTroca({ plano_id: plano.id, ciclo });
    const cobra = simulacao.data && simulacao.data.valor_centavos > 0;

    return (
        <ConfirmacaoTroca
            {...props}
            titulo={`Mudar para o ${plano.nome} ${ciclo}?`}
            acao={cobra ? "Gerar fatura" : "Confirmar mudança"}
            pronto={simulacao.isSuccess}
        >
            {simulacao.isPending ? <Carregando /> : null}
            {simulacao.isError ? <Aviso variante="erro">{extrairMensagemErro(simulacao.error)}</Aviso> : null}
            {simulacao.data ? (
                <>
                    <dl className={styles.resumo}>
                        <div>
                            <dt>Para pagar agora</dt>
                            <dd>{formatarCentavos(simulacao.data.valor_centavos)}</dd>
                        </div>
                        <div>
                            <dt>
                                Próxima fatura, em{" "}
                                {AssinaturaUtils.formatarVencimento(simulacao.data.proximo_vencimento)}
                            </dt>
                            <dd>{formatarCentavos(simulacao.data.proximo_valor_centavos)}</dd>
                        </div>
                    </dl>
                    <p>{AssinaturaUtils.descreverTroca(simulacao.data)}</p>
                </>
            ) : null}
        </ConfirmacaoTroca>
    );
}
