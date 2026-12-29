import {
    type EtapaPagamento,
    formatarCentavos,
    formatarDia,
    montarLinkWhatsapp,
    NOMES_METODO_PAGAMENTO,
    obterInicioDoDiaBrasilia,
    type Orcamento,
    StatusCobranca,
} from "@fechadin/shared";
import { Send } from "lucide-react";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import Carimbo from "../../../components/Carimbo";
import Folha from "../../../components/Folha";
import LinkBotao from "../../../components/LinkBotao";
import { useCobrarEtapa, useConferirPagamento } from "../../../queries/orcamento.queries";
import styles from "../../../styles/PagamentoAprovado.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import { STATUS_COBRANCA } from "../../../utils/Types";
import * as OrcamentosUtils from "./OrcamentosUtils";

const descreverEtapa = ({ status, metodo, parcelas, pago_em }: EtapaPagamento): string => {
    const forma = metodo && `${NOMES_METODO_PAGAMENTO[metodo]}${parcelas && parcelas > 1 ? ` em ${parcelas}x` : ""}`;

    if (status === StatusCobranca.PAGA) {
        return [forma, pago_em && `pago em ${formatarDia(obterInicioDoDiaBrasilia(pago_em).toISOString())}`]
            .filter(Boolean)
            .join(", ");
    }

    if (status === StatusCobranca.PENDENTE) {
        return forma ? `O cliente escolheu ${forma}` : "O cliente já pode pagar pelo link";
    }

    return status === StatusCobranca.ESTORNADA ? "O valor voltou para o cliente" : "Ainda não cobrada";
};

/** Etapas do pagamento pelo link, com o botão que cobra a próxima; não aparece fora dele. */
export default function PagamentoAprovado({ orcamento }: { orcamento: Orcamento }) {
    const { id, pagamento, link_publico, conteudo } = orcamento;
    const cobrarEtapa = useCobrarEtapa(id);
    const conferirPagamento = useConferirPagamento(id);

    if (!pagamento) {
        return null;
    }

    const { etapas, proxima_etapa } = pagamento;
    const proxima = etapas.find(({ numero }) => numero === proxima_etapa);
    const aberta = etapas.find(({ status }) => status === StatusCobranca.PENDENTE);
    const erro = cobrarEtapa.error ?? conferirPagamento.error;

    return (
        <Folha titulo="Pagamento" ordem={1}>
            <ol className={styles.etapas}>
                {etapas.map((etapa) => (
                    <li key={etapa.numero}>
                        <span className={styles.texto}>
                            <strong>{etapa.descricao}</strong>
                            <span>{descreverEtapa(etapa)}</span>
                        </span>
                        <strong className={etapa.status === StatusCobranca.PAGA ? styles.pago : styles.valor}>
                            {formatarCentavos(etapa.valor_centavos)}
                        </strong>
                        <Carimbo {...STATUS_COBRANCA[etapa.status ?? "nao_cobrada"]} />
                    </li>
                ))}
            </ol>

            {erro ? <Aviso variante="erro">{extrairMensagemErro(erro)}</Aviso> : null}

            {proxima ? (
                <div className={styles.acoes}>
                    <Botao carregando={cobrarEtapa.isPending} onClick={() => cobrarEtapa.mutate()}>
                        Cobrar {formatarCentavos(proxima.valor_centavos)}
                    </Botao>
                    <p>Libera &quot;{proxima.descricao}&quot; no mesmo link. Depois, avise o cliente.</p>
                </div>
            ) : null}

            {aberta && link_publico ? (
                <div className={styles.acoes}>
                    <LinkBotao
                        urlExterna={montarLinkWhatsapp(
                            conteudo.cliente.telefone,
                            OrcamentosUtils.montarMensagemCobranca(conteudo, aberta, link_publico),
                        )}
                    >
                        <Send size={20} aria-hidden="true" />
                        Avisar o cliente
                    </LinkBotao>
                    <Botao
                        variante="secundario"
                        carregando={conferirPagamento.isPending}
                        onClick={() => conferirPagamento.mutate()}
                    >
                        Conferir pagamento
                    </Botao>
                    {conferirPagamento.isSuccess ? (
                        <p role="status">Ainda não caiu. Quando o cliente pagar, a tela muda sozinha.</p>
                    ) : null}
                </div>
            ) : null}
        </Folha>
    );
}
