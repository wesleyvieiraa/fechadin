import {
    type EventoWebhook,
    type FiltrosWebhooks,
    PermissaoAdmin,
    SITUACOES_WEBHOOK,
    type SituacaoWebhook,
} from "@fechadin/shared";
import { Eye, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";

import BotaoIcone from "../../../components/BotaoIcone";
import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import FiltroSituacao from "../../../components/FiltroSituacao";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { useDebounce } from "../../../hooks/useDebounce";
import { usePode } from "../../../queries/autenticacao.queries";
import { useListaWebhooks, useReprocessarWebhook } from "../../../queries/sistema.queries";
import styles from "../../../styles/Sistema.module.css";
import { alertaSucesso, confirmar } from "../../../utils/alerts";
import { formatarDataHora } from "../../../utils/Utils";
import ModalConteudo from "./ModalConteudo";
import * as SistemaUtils from "./SistemaUtils";

export default function WebhooksSistema() {
    const pode = usePode();
    const [parametros, setParametros] = useSearchParams();
    const situacao = SistemaUtils.lerFiltro(parametros.get("situacao"), SITUACOES_WEBHOOK);
    const [busca, setBusca] = useState("");
    const [pagina, setPagina] = useState({ page: 1, rows: 15 });
    const [direcao, setDirecao] = useState<FiltrosWebhooks["direcao"]>("desc");
    const [aberto, setAberto] = useState<EventoWebhook | null>(null);
    const buscaEstavel = useDebounce(busca.trim());
    const reprocessarWebhook = useReprocessarWebhook();

    const { data, isPending, isFetching, isError, refetch } = useListaWebhooks({
        ...pagina,
        direcao,
        ordenar_por: "recebido_em",
        situacao,
        busca: buscaEstavel,
    });

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const mudarSituacao = (valor: SituacaoWebhook) => {
        setParametros(valor === "todos" ? {} : { situacao: valor });
        setPagina({ ...pagina, page: 1 });
    };

    const reprocessar = async (evento: EventoWebhook) => {
        const confirmado = await confirmar({
            titulo: "Processar o aviso de novo?",
            mensagem: `O aviso ${evento.tipo ?? evento.evento_id} volta para a fila de pagamentos. Aplicar o mesmo aviso duas vezes não tem efeito.`,
            textoConfirmar: "Processar",
        });

        if (confirmado) {
            reprocessarWebhook.mutate(evento.id, { onSuccess: () => alertaSucesso("O aviso voltou para a fila.") });
        }
    };

    const colunas: ColunaTabela<EventoWebhook>[] = [
        {
            chave: "recebido_em",
            titulo: "Recebido",
            ordenavel: true,
            renderizar: (evento) => <span className={styles.data}>{formatarDataHora(evento.recebido_em)}</span>,
        },
        {
            chave: "tipo",
            titulo: "Aviso",
            renderizar: (evento) => (
                <span className={styles.aviso}>
                    <code className={styles.codigo}>{evento.tipo ?? "-"}</code>
                    <span className={styles.apoio}>
                        {evento.provedor} · {evento.evento_id}
                    </span>
                </span>
            ),
        },
        {
            chave: "estado",
            titulo: "Estado",
            renderizar: (evento) => (
                <span className={styles.estado}>
                    <Carimbo {...SistemaUtils.obterCarimboWebhook(evento.estado)} />
                    {evento.motivo_falha ? (
                        <span className={styles.motivo} title={evento.motivo_falha}>
                            {SistemaUtils.resumirMotivo(evento.motivo_falha)}
                        </span>
                    ) : null}
                </span>
            ),
        },
        {
            chave: "opcoes",
            titulo: "Opções",
            alinhamento: "direita",
            renderizar: (evento) => (
                <span className={styles.opcoes}>
                    <BotaoIcone
                        rotulo={`Ver o conteúdo do aviso ${evento.evento_id}`}
                        onClick={() => setAberto(evento)}
                    >
                        <Eye size={18} aria-hidden="true" />
                    </BotaoIcone>
                    {pode(PermissaoAdmin.SISTEMA_REPROCESSAR) && SistemaUtils.podeReprocessarWebhook(evento.estado) ? (
                        <BotaoIcone
                            rotulo={`Processar o aviso ${evento.evento_id} de novo`}
                            disabled={reprocessarWebhook.isPending}
                            onClick={() => void reprocessar(evento)}
                        >
                            <RotateCcw size={18} aria-hidden="true" />
                        </BotaoIcone>
                    ) : null}
                </span>
            ),
        },
    ];

    return (
        <div className={styles.pagina}>
            <FiltroSituacao
                rotulo="Situação do aviso"
                opcoes={SistemaUtils.OPCOES_SITUACAO_WEBHOOK}
                valor={situacao}
                contagens={data?.contagens}
                aoMudar={mudarSituacao}
            />

            <Cartao semEspaco>
                <Tabela
                    legenda="Avisos recebidos dos provedores de pagamento"
                    colunas={colunas}
                    registros={data?.data ?? []}
                    chaveRegistro={(evento) => evento.id}
                    total={data?.total ?? 0}
                    pagina={pagina.page}
                    porPagina={pagina.rows}
                    carregando={isPending || isFetching}
                    textoVazio={busca ? "Nenhum aviso encontrado." : "Nenhum aviso nesta situação."}
                    busca={busca}
                    ordenacao={{ coluna: "recebido_em", direcao }}
                    aoBuscar={(texto) => {
                        setBusca(texto);
                        setPagina({ ...pagina, page: 1 });
                    }}
                    aoOrdenar={(ordenacao) => setDirecao(ordenacao.direcao)}
                    aoMudarPagina={(page) => setPagina({ ...pagina, page })}
                    aoMudarPorPagina={(rows) => setPagina({ page: 1, rows })}
                    aoAtualizar={() => void refetch()}
                />
            </Cartao>

            {aberto ? (
                <ModalConteudo
                    titulo={aberto.tipo ?? "Aviso"}
                    dados={[
                        { rotulo: "Provedor", valor: aberto.provedor },
                        { rotulo: "Id do evento", valor: <code className={styles.codigo}>{aberto.evento_id}</code> },
                        { rotulo: "Recebido em", valor: formatarDataHora(aberto.recebido_em) },
                        {
                            rotulo: "Processado em",
                            valor: aberto.processado_em ? formatarDataHora(aberto.processado_em) : "-",
                        },
                        { rotulo: "Estado", valor: SistemaUtils.obterCarimboWebhook(aberto.estado).rotulo },
                    ]}
                    tituloConteudo="Conteúdo recebido"
                    conteudo={aberto.conteudo}
                    aoFechar={() => setAberto(null)}
                />
            ) : null}
        </div>
    );
}
