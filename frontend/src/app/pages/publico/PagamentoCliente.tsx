import {
    formatarCentavos,
    type OpcaoPagamento,
    type PagamentoIniciado,
    type PagamentoPublico,
    StatusCobranca,
} from "@fechadin/shared";
import { Check } from "lucide-react";
import { useState } from "react";

import Botao from "../../components/Botao";
import Carregando from "../../components/Carregando";
import { useOpcoesPagamento } from "../../queries/orcamento-publico.queries";
import styles from "../../styles/PagamentoCliente.module.css";
import EscolhaPagamento from "./EscolhaPagamento";
import PagamentoAberto from "./PagamentoAberto";

type PropsPagamentoCliente = { token: string; pagamento: PagamentoPublico; empresaNome: string; previa: boolean };

type PropsEtapaAberta = { token: string; pagamento: PagamentoPublico; previa: boolean };

/** Escolha da forma e, depois dela, como pagar; dá para voltar e trocar. */
function EtapaAberta({ token, pagamento, previa }: PropsEtapaAberta) {
    const { data: opcoes, isError, isFetching, refetch } = useOpcoesPagamento(token, pagamento.etapa_aberta);
    const [iniciado, setIniciado] = useState<PagamentoIniciado | null>(null);

    if (iniciado) {
        return <PagamentoAberto token={token} pagamento={iniciado} aoTrocar={() => setIniciado(null)} />;
    }

    if (isError) {
        return (
            <div className={styles.falha} role="alert">
                <p>Não conseguimos carregar as formas de pagamento.</p>
                <Botao variante="secundario" carregando={isFetching} onClick={() => void refetch()}>
                    Tentar de novo
                </Botao>
            </div>
        );
    }

    return opcoes ? (
        <EscolhaPagamento
            token={token}
            opcoes={opcoes satisfies OpcaoPagamento[]}
            pagamento={pagamento}
            previa={previa}
            aoIniciar={setIniciado}
        />
    ) : (
        <Carregando />
    );
}

/** Etapas do orçamento aprovado e o pagamento da que está aberta. */
export default function PagamentoCliente({ token, pagamento, empresaNome, previa }: PropsPagamentoCliente) {
    const { etapas, etapa_aberta } = pagamento;
    const aberta = etapas.find(({ numero }) => numero === etapa_aberta);
    const tudoPago = etapas.every(({ status }) => status === StatusCobranca.PAGA);

    return (
        <section className={`${styles.pagamento} ds-entrada`} style={{ "--ordem": 1 }}>
            <header className={styles.topo}>
                {aberta ? (
                    <>
                        <h2>{etapas.length > 1 ? aberta.descricao : "Falta só o pagamento"}</h2>
                        <strong className={styles.valor}>{formatarCentavos(aberta.valor_centavos)}</strong>
                    </>
                ) : (
                    <>
                        <h2>{tudoPago ? "Pagamento completo" : "Pagamento em dia"}</h2>
                        <p>
                            {tudoPago
                                ? `${empresaNome} já recebeu o aviso. Obrigado!`
                                : `Quando chegar a próxima etapa, ${empresaNome} avisa, e você paga por este mesmo link.`}
                        </p>
                    </>
                )}
            </header>

            {etapas.length > 1 ? (
                <ol className={styles.etapas}>
                    {etapas.map(({ numero, descricao, valor_centavos, status }) => (
                        <li key={numero} aria-current={numero === etapa_aberta ? "step" : undefined}>
                            <span className={status === StatusCobranca.PAGA ? styles.feita : styles.marca}>
                                {status === StatusCobranca.PAGA ? (
                                    <Check size={16} strokeWidth={3} aria-label="Paga" />
                                ) : (
                                    numero
                                )}
                            </span>
                            <span>{descricao}</span>
                            <strong>{formatarCentavos(valor_centavos)}</strong>
                        </li>
                    ))}
                </ol>
            ) : null}

            {aberta ? <EtapaAberta key={aberta.numero} token={token} pagamento={pagamento} previa={previa} /> : null}
        </section>
    );
}
