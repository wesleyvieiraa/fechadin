import { NOMES_TIPO_ATENDIMENTO, StatusAtendimento } from "@fechadin/shared";
import { isAxiosError } from "axios";
import { useEffect } from "react";
import { useParams } from "react-router";

import Aviso from "../../../components/Aviso";
import Carimbo from "../../../components/Carimbo";
import Carregando from "../../../components/Carregando";
import ErroCarregamento from "../../../components/ErroCarregamento";
import Folha from "../../../components/Folha";
import TopoPagina from "../../../components/TopoPagina";
import { useAtendimento, useMarcarAtendimentoLido } from "../../../queries/atendimento.queries";
import styles from "../../../styles/DetalhesAtendimento.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import { STATUS_ATENDIMENTO } from "../../../utils/Types";
import ConversaAtendimento from "./ConversaAtendimento";
import FormularioResposta from "./FormularioResposta";

const VOLTAR = { para: "/ajuda", rotulo: "Voltar para ajuda" };

type PropsDetalhesAtendimento = {
    /** Sessão aberta pelo admin: abrir a conversa não a marca como lida. */
    emSuporte: boolean;
};

export default function DetalhesAtendimento({ emSuporte }: PropsDetalhesAtendimento) {
    const { atendimentoId = "" } = useParams();
    const { data: atendimento, isPending, error, refetch } = useAtendimento(atendimentoId);
    const { mutate: marcarLido } = useMarcarAtendimentoLido();
    const deveMarcar = !emSuporte && atendimento?.nao_lido === true;

    useEffect(() => {
        if (deveMarcar) {
            marcarLido(atendimentoId);
        }
    }, [atendimentoId, deveMarcar, marcarLido]);

    if (isPending) {
        return <Carregando />;
    }

    if (!atendimento) {
        return (
            <div className={styles.pagina}>
                <TopoPagina titulo="Ajuda" voltar={VOLTAR} />
                <ErroCarregamento
                    mensagem={isAxiosError(error) && error.response ? extrairMensagemErro(error) : undefined}
                    aoTentarNovamente={() => void refetch()}
                />
            </div>
        );
    }

    const { status, tipo, assunto, mensagens } = atendimento;

    return (
        <div className={styles.pagina}>
            <TopoPagina titulo={assunto} voltar={VOLTAR} />

            <div className={styles.situacao}>
                <span key={status} className="ds-troca">
                    <Carimbo {...STATUS_ATENDIMENTO[status]} />
                </span>
                <span>{NOMES_TIPO_ATENDIMENTO[tipo]}</span>
            </div>

            <ConversaAtendimento mensagens={mensagens} />

            <Folha titulo="Responder" ordem={1}>
                {status === StatusAtendimento.RESOLVIDO ? (
                    <div className={styles.aviso}>
                        <Aviso variante="sucesso">
                            Resolvido. Se ainda precisar, escreva abaixo que a gente reabre.
                        </Aviso>
                    </div>
                ) : null}
                <FormularioResposta key={atendimentoId} atendimentoId={atendimentoId} />
            </Folha>
        </div>
    );
}
