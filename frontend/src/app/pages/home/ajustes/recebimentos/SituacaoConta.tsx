import type { StatusContaPagamento } from "@fechadin/shared";
import { type PendenciaConta } from "@fechadin/shared";
import { ExternalLink } from "lucide-react";

import Carimbo from "../../../../components/Carimbo";
import Folha from "../../../../components/Folha";
import LinkBotao from "../../../../components/LinkBotao";
import styles from "../../../../styles/RecebimentosAjustes.module.css";
import { STATUS_CONTA_PAGAMENTO } from "../../../../utils/Types";

const TEXTOS: Record<Exclude<StatusContaPagamento, "aprovada">, string> = {
    pendente: "Sua conta foi aberta. Falta enviar o que está abaixo para ela ser aprovada.",
    em_analise:
        "Seus dados estão em análise. Assim que a conta for aprovada, seus orçamentos já podem cobrar pelo link.",
    recusada: "A conta não foi aprovada. Fale com a gente pela Ajuda para ver o que dá para fazer.",
};

const SITUACOES_PENDENCIA: Record<PendenciaConta["status"], string> = {
    pendente: "Falta enviar",
    em_analise: "Em análise",
    recusada: "Recusado, envie de novo",
};

type PropsSituacaoConta = { status: Exclude<StatusContaPagamento, "aprovada">; pendencias: PendenciaConta[] };

/** Conta ainda não aprovada: em que pé está e o que falta enviar. */
export default function SituacaoConta({ status, pendencias }: PropsSituacaoConta) {
    return (
        <Folha titulo="Sua conta de recebimento">
            <div className={styles.situacao}>
                <Carimbo {...STATUS_CONTA_PAGAMENTO[status]} />
                <p>{TEXTOS[status]}</p>
            </div>

            {pendencias.length > 0 ? (
                <ul className={styles.linhas}>
                    {pendencias.map((pendencia) => (
                        <li key={pendencia.titulo}>
                            <span className={styles.texto}>
                                <strong>{pendencia.titulo}</strong>
                                <span>{SITUACOES_PENDENCIA[pendencia.status]}</span>
                                {pendencia.descricao ? <span>{pendencia.descricao}</span> : null}
                            </span>
                            {pendencia.url_envio && pendencia.status !== "em_analise" ? (
                                <LinkBotao variante="secundario" urlExterna={pendencia.url_envio}>
                                    Enviar
                                    <ExternalLink size={18} aria-hidden="true" />
                                </LinkBotao>
                            ) : null}
                        </li>
                    ))}
                </ul>
            ) : null}
        </Folha>
    );
}
