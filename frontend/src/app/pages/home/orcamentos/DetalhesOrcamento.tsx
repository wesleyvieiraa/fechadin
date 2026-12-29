import { estaEditavel, formatarNumeroOrcamento, StatusOrcamento } from "@fechadin/shared";
import { isAxiosError } from "axios";
import { useParams } from "react-router";

import TopoPagina from "../../../components/TopoPagina";
import BarraAcoes from "../../../components/BarraAcoes";
import Carimbo from "../../../components/Carimbo";
import Carregando from "../../../components/Carregando";
import ErroCarregamento from "../../../components/ErroCarregamento";
import LinkBotao from "../../../components/LinkBotao";
import { useOrcamento } from "../../../queries/orcamento.queries";
import styles from "../../../styles/DetalhesOrcamento.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import { STATUS_ORCAMENTO } from "../../../utils/Types";
import AcoesOrcamento from "./AcoesOrcamento";
import FolhaOrcamento from "./FolhaOrcamento";
import HistoricoOrcamento from "./HistoricoOrcamento";
import PagamentoAprovado from "./PagamentoAprovado";
import RespostaRecebida from "./RespostaRecebida";

export default function DetalhesOrcamento() {
    const { orcamentoId = "" } = useParams();
    const { data: orcamento, isPending, error, refetch } = useOrcamento(orcamentoId);

    if (isPending) {
        return <Carregando />;
    }

    if (!orcamento) {
        return (
            <div className={styles.pagina}>
                <TopoPagina titulo="Orçamento" />
                <ErroCarregamento
                    mensagem={isAxiosError(error) && error.response ? extrairMensagemErro(error) : undefined}
                    aoTentarNovamente={() => void refetch()}
                />
            </div>
        );
    }

    const { status, conteudo } = orcamento;
    const urlEdicao = estaEditavel(status, conteudo.valido_ate) ? `/orcamentos/${orcamento.id}/editar` : undefined;

    return (
        <div className={styles.pagina}>
            <TopoPagina titulo={formatarNumeroOrcamento(conteudo.numero)} numerador>
                <Carimbo {...STATUS_ORCAMENTO[status]} />
            </TopoPagina>
            <RespostaRecebida orcamento={orcamento}>
                {urlEdicao && status === StatusOrcamento.ALTERACAO_SOLICITADA ? (
                    <LinkBotao variante="secundario" para={urlEdicao} className={styles.ajustar}>
                        Ajustar orçamento
                    </LinkBotao>
                ) : null}
            </RespostaRecebida>
            <BarraAcoes className={styles.acoes}>
                <AcoesOrcamento key={`${orcamento.id}-${conteudo.versao}`} orcamento={orcamento} />
            </BarraAcoes>
            <PagamentoAprovado orcamento={orcamento} />
            <FolhaOrcamento conteudo={conteudo} clienteId={orcamento.cliente_id} urlEdicao={urlEdicao} />
            <HistoricoOrcamento orcamento={orcamento} />
        </div>
    );
}
