import { type Orcamento, StatusOrcamento, TipoEventoOrcamento } from "@fechadin/shared";
import type { ReactNode } from "react";

import styles from "../../../styles/RespostaRecebida.module.css";
import { formatarMomento } from "../../../utils/Utils";

const EVENTO_DO_STATUS: Partial<Record<StatusOrcamento, TipoEventoOrcamento>> = {
    [StatusOrcamento.VISUALIZADO]: TipoEventoOrcamento.VISUALIZADO,
    [StatusOrcamento.APROVADO]: TipoEventoOrcamento.APROVADO,
    [StatusOrcamento.ALTERACAO_SOLICITADA]: TipoEventoOrcamento.ALTERACAO_SOLICITADA,
    [StatusOrcamento.PAGO_PARCIAL]: TipoEventoOrcamento.PAGAMENTO_RECEBIDO,
    [StatusOrcamento.PAGO]: TipoEventoOrcamento.PAGAMENTO_RECEBIDO,
};

const CLASSES: Partial<Record<TipoEventoOrcamento, string>> = {
    [TipoEventoOrcamento.APROVADO]: styles.aprovado,
    [TipoEventoOrcamento.ALTERACAO_SOLICITADA]: styles.alteracaoSolicitada,
    [TipoEventoOrcamento.PAGAMENTO_RECEBIDO]: styles.aprovado,
};

type PropsRespostaRecebida = {
    orcamento: Orcamento;
    /** Ação para responder ao cliente, embaixo do texto. */
    children?: ReactNode;
};

/** Destaque do último passo do cliente; não aparece quando o status atual não veio dele. */
export default function RespostaRecebida({ orcamento, children }: PropsRespostaRecebida) {
    const { status, eventos, conteudo } = orcamento;
    const evento = eventos.findLast(({ tipo }) => tipo === EVENTO_DO_STATUS[status]);

    if (!evento) {
        return null;
    }

    const momento = formatarMomento(evento.criado_em);
    const clienteNome = conteudo.cliente.nome;
    const textos: Record<TipoEventoOrcamento, ReactNode> = {
        enviado: null,
        visualizado: (
            <p>
                <strong>{clienteNome} abriu o orçamento</strong> {momento}. Ainda não respondeu.
            </p>
        ),
        aprovado: (
            <p>
                <strong>{evento.nome} aprovou o orçamento</strong> {momento}.
            </p>
        ),
        alteracao_solicitada: (
            <>
                <p>
                    <strong>{clienteNome} pediu alteração</strong> {momento}:
                </p>
                <blockquote>{evento.mensagem}</blockquote>
            </>
        ),
        pagamento_recebido: (
            <p>
                <strong>{status === StatusOrcamento.PAGO ? "Tudo pago" : `${clienteNome} fez um pagamento`}</strong>{" "}
                {momento}. {evento.mensagem}
            </p>
        ),
        pagamento_estornado: null,
    };

    return (
        <section className={`${styles.resposta} ${CLASSES[evento.tipo] ?? ""} ds-entrada`}>
            {textos[evento.tipo]}
            {children}
        </section>
    );
}
