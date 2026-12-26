import { NOMES_TIPO_ATENDIMENTO, PermissaoAdmin } from "@fechadin/shared";
import { Link, useParams } from "react-router";

import Carimbo from "../../../components/Carimbo";
import Carregando from "../../../components/Carregando";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import FiltroSituacao from "../../../components/FiltroSituacao";
import LinkVoltar from "../../../components/LinkVoltar";
import ListaDados from "../../../components/ListaDados";
import { useAtendimento, useMudarStatusAtendimento } from "../../../queries/atendimento.queries";
import { usePode } from "../../../queries/autenticacao.queries";
import styles from "../../../styles/Atendimentos.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import { formatarDataHora } from "../../../utils/Utils";
import * as AtendimentosUtils from "./AtendimentosUtils";
import ConversaAtendimento from "./ConversaAtendimento";
import FormularioResposta from "./FormularioResposta";

export default function DetalhesAtendimento() {
    const { atendimentoId = "" } = useParams();
    const pode = usePode();
    const { data: atendimento, isPending, isError, error, refetch } = useAtendimento(atendimentoId);
    const mudarStatus = useMudarStatusAtendimento(atendimentoId);
    const podeResponder = pode(PermissaoAdmin.ATENDIMENTOS_RESPONDER);

    if (isPending) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento mensagem={extrairMensagemErro(error)} aoTentarNovamente={() => void refetch()} />;
    }

    const status = mudarStatus.isPending ? mudarStatus.variables : atendimento.status;

    const mudar = (novoStatus: typeof status) => {
        if (novoStatus !== status) {
            mudarStatus.mutate(novoStatus);
        }
    };

    return (
        <div className={styles.pagina}>
            <header className={styles.topo}>
                <LinkVoltar para="/atendimentos" rotulo="Voltar para os atendimentos" />
                <h2 className={styles.assunto}>{atendimento.assunto}</h2>
                <Carimbo {...AtendimentosUtils.STATUS_ATENDIMENTO[status]} />
            </header>

            <div className={styles.colunas}>
                <Cartao titulo="Conversa">
                    <ConversaAtendimento mensagens={atendimento.mensagens} />
                    {podeResponder ? <FormularioResposta key={atendimentoId} atendimentoId={atendimentoId} /> : null}
                </Cartao>

                <div className={styles.coluna}>
                    {podeResponder ? (
                        <Cartao titulo="Situação" subtitulo="O cliente vê a mudança na hora.">
                            <FiltroSituacao
                                rotulo="Situação do atendimento"
                                opcoes={AtendimentosUtils.OPCOES_STATUS}
                                valor={status}
                                aoMudar={mudar}
                            />
                        </Cartao>
                    ) : null}

                    <Cartao titulo="Detalhes">
                        <ListaDados
                            dados={[
                                { rotulo: "Tipo", valor: NOMES_TIPO_ATENDIMENTO[atendimento.tipo] },
                                {
                                    rotulo: "Cliente",
                                    valor: pode(PermissaoAdmin.CLIENTES_VISUALIZAR) ? (
                                        <Link className={styles.link} to={`/empresas/${atendimento.empresa_id}`}>
                                            {atendimento.empresa_nome}
                                        </Link>
                                    ) : (
                                        atendimento.empresa_nome
                                    ),
                                },
                                { rotulo: "Aberto por", valor: atendimento.usuario_nome ?? "Conta excluída" },
                                { rotulo: "E-mail", valor: atendimento.usuario_email ?? "-" },
                                { rotulo: "Aberto em", valor: formatarDataHora(atendimento.criado_em) },
                            ]}
                        />
                    </Cartao>
                </div>
            </div>
        </div>
    );
}
