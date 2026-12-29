import {
    estaFechado,
    estaVencido,
    type EventoOrcamento,
    formatarCentavos,
    type Orcamento,
    TipoEventoOrcamento,
    type VersaoOrcamento,
} from "@fechadin/shared";
import type { ReactNode } from "react";

import Folha from "../../../components/Folha";
import styles from "../../../styles/HistoricoOrcamento.module.css";
import { formatarMomento } from "../../../utils/Utils";

type PassoHistorico = {
    id: string;
    titulo: string;
    criado_em: string;
    conquista?: boolean;
    detalhe?: ReactNode;
};

const CONQUISTAS: TipoEventoOrcamento[] = [TipoEventoOrcamento.APROVADO, TipoEventoOrcamento.PAGAMENTO_RECEBIDO];

const montarPassoEvento = (evento: EventoOrcamento, clienteNome: string): PassoHistorico => {
    const titulos: Record<TipoEventoOrcamento, string> = {
        enviado: `Enviado para ${clienteNome}`,
        visualizado: "Aberto pelo cliente",
        aprovado: `Aprovado por ${evento.nome}`,
        alteracao_solicitada: "Alteração pedida",
        pagamento_recebido: "Pagamento recebido",
        pagamento_estornado: "Pagamento devolvido ao cliente",
    };
    const citacao = evento.tipo === TipoEventoOrcamento.ALTERACAO_SOLICITADA;

    return {
        id: evento.id,
        titulo: titulos[evento.tipo],
        criado_em: evento.criado_em,
        conquista: CONQUISTAS.includes(evento.tipo),
        detalhe: evento.mensagem ? citacao ? <q>{evento.mensagem}</q> : <span>{evento.mensagem}</span> : null,
    };
};

/** Com mais de uma versão, cada passo traz o total dela; as substituídas também levam ao próprio PDF. */
const montarPassoVersao = (versao: VersaoOrcamento, versaoAtual: number): PassoHistorico => ({
    id: `versao-${versao.numero}`,
    titulo: versao.numero === 1 ? "Criado na plataforma" : `Editado, versão ${versao.numero}`,
    criado_em: versao.criado_em,
    detalhe:
        versaoAtual > 1 ? (
            <span>
                Total de {formatarCentavos(versao.total_centavos)}
                {versao.pdf_url && versao.numero < versaoAtual ? (
                    <a href={versao.pdf_url} target="_blank" rel="noreferrer">
                        PDF da versão {versao.numero}
                    </a>
                ) : null}
            </span>
        ) : null,
});

/** Linha do tempo do orçamento; termina no passo que falta enquanto o cliente pode responder. */
export default function HistoricoOrcamento({ orcamento }: { orcamento: Orcamento }) {
    const { status, conteudo, eventos, versoes, link_publico } = orcamento;
    const aguardando = link_publico && !estaFechado(status) && !estaVencido(status, conteudo.valido_ate);
    const passos = [
        ...versoes.map((versao) => montarPassoVersao(versao, conteudo.versao)),
        ...eventos.map((evento) => montarPassoEvento(evento, conteudo.cliente.nome)),
    ].sort((primeiro, segundo) => Date.parse(primeiro.criado_em) - Date.parse(segundo.criado_em));

    return (
        <Folha titulo="Histórico" ordem={2}>
            <ol className={styles.historico}>
                {passos.map((passo) => (
                    <li key={passo.id} className={passo.conquista ? styles.conquista : undefined}>
                        <strong>{passo.titulo}</strong>
                        <span>{formatarMomento(passo.criado_em)}</span>
                        {passo.detalhe}
                    </li>
                ))}
                {aguardando ? (
                    <li className={styles.pendente}>
                        <strong>Aprovado</strong>
                        <span>Esperando o cliente</span>
                    </li>
                ) : null}
            </ol>
        </Folha>
    );
}
