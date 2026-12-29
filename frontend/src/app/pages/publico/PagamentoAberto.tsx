import { formatarCentavos, MetodoPagamento, type PagamentoIniciado } from "@fechadin/shared";
import { ExternalLink } from "lucide-react";

import Aviso from "../../components/Aviso";
import Botao from "../../components/Botao";
import LinkBotao from "../../components/LinkBotao";
import PixCopiaCola from "../../components/PixCopiaCola";
import { useAcompanharPagamento, useConferirPagamento } from "../../queries/orcamento-publico.queries";
import styles from "../../styles/PagamentoCliente.module.css";
import { extrairMensagemErro } from "../../utils/alerts";

type PropsPagamentoAberto = { token: string; pagamento: PagamentoIniciado; aoTrocar: () => void };

/** Pix na própria página; cartão e boleto, na página do provedor. A tela muda sozinha quando o pagamento cai. */
export default function PagamentoAberto({ token, pagamento, aoTrocar }: PropsPagamentoAberto) {
    const { metodo, parcelas, total_centavos, pix, url_pagamento } = pagamento;
    const conferirPagamento = useConferirPagamento(token);
    const boleto = metodo === MetodoPagamento.BOLETO;

    useAcompanharPagamento(token);

    return (
        <div className={`${styles.aberto} ds-entrada`}>
            <p className={styles.resumo}>
                Total de <strong>{formatarCentavos(total_centavos)}</strong>
                {parcelas > 1 ? ` em ${parcelas}x` : ""}
            </p>

            {pix ? (
                <PixCopiaCola {...pix}>Assim que o Pix cair, esta página confirma o pagamento.</PixCopiaCola>
            ) : (
                <>
                    <LinkBotao urlExterna={url_pagamento} className={styles.pagar}>
                        {boleto ? "Abrir boleto" : "Pagar com cartão"}
                        <ExternalLink size={20} aria-hidden="true" />
                    </LinkBotao>
                    <p className={styles.nota}>
                        {boleto
                            ? "O boleto leva até 3 dias úteis para confirmar. Você pode fechar esta página."
                            : "A página segura do Asaas abre em outra aba. Depois de pagar, volte aqui."}
                    </p>
                </>
            )}

            {conferirPagamento.isError ? (
                <Aviso variante="erro">{extrairMensagemErro(conferirPagamento.error)}</Aviso>
            ) : conferirPagamento.isSuccess ? (
                <Aviso>Ainda não recebemos a confirmação. Se você já pagou, espere um pouco e confira de novo.</Aviso>
            ) : null}

            <div className={styles.botoes}>
                <Botao variante="texto" disabled={conferirPagamento.isPending} onClick={aoTrocar}>
                    Mudar a forma de pagamento
                </Botao>
                <Botao
                    variante="secundario"
                    carregando={conferirPagamento.isPending}
                    onClick={() => conferirPagamento.mutate()}
                >
                    Já paguei
                </Botao>
            </div>
        </div>
    );
}
