import { type FiltrosGateway, type RegistroGateway, SITUACOES_GATEWAY, type SituacaoGateway } from "@fechadin/shared";
import { Eye } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";

import BotaoIcone from "../../../components/BotaoIcone";
import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import FiltroSituacao from "../../../components/FiltroSituacao";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { useDebounce } from "../../../hooks/useDebounce";
import { useListaGateway } from "../../../queries/sistema.queries";
import styles from "../../../styles/Sistema.module.css";
import { formatarDataHora } from "../../../utils/Utils";
import ModalConteudo from "./ModalConteudo";
import * as SistemaUtils from "./SistemaUtils";

/** Chamadas feitas ao provedor de pagamento e avisos dele que foram descartados; só leitura. */
export default function GatewaySistema() {
    const [parametros, setParametros] = useSearchParams();
    const situacao = SistemaUtils.lerFiltro(parametros.get("situacao"), SITUACOES_GATEWAY);
    const [busca, setBusca] = useState("");
    const [pagina, setPagina] = useState({ page: 1, rows: 15 });
    const [direcao, setDirecao] = useState<FiltrosGateway["direcao"]>("desc");
    const [aberto, setAberto] = useState<RegistroGateway | null>(null);
    const buscaEstavel = useDebounce(busca.trim());

    const { data, isPending, isFetching, isError, refetch } = useListaGateway({
        ...pagina,
        direcao,
        ordenar_por: "criado_em",
        situacao,
        busca: buscaEstavel,
    });

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const mudarSituacao = (valor: SituacaoGateway) => {
        setParametros(valor === "todas" ? {} : { situacao: valor });
        setPagina({ ...pagina, page: 1 });
    };

    const renderizarCliente = ({ empresa_id, empresa_nome }: RegistroGateway) => {
        if (!empresa_id) {
            return <span className={styles.apoio}>-</span>;
        }

        return empresa_nome ? (
            <Link className={styles.link} to={`/empresas/${empresa_id}`}>
                {empresa_nome}
            </Link>
        ) : (
            <span className={styles.apoio}>Conta excluída</span>
        );
    };

    const colunas: ColunaTabela<RegistroGateway>[] = [
        {
            chave: "criado_em",
            titulo: "Quando",
            ordenavel: true,
            renderizar: (registro) => <span className={styles.data}>{formatarDataHora(registro.criado_em)}</span>,
        },
        {
            chave: "operacao",
            titulo: "Operação",
            renderizar: (registro) => (
                <span className={styles.aviso}>
                    <span>{SistemaUtils.ROTULOS_OPERACAO_GATEWAY[registro.operacao]}</span>
                    <span className={styles.apoio}>{registro.fatura_descricao ?? registro.provedor}</span>
                </span>
            ),
        },
        { chave: "empresa", titulo: "Cliente", renderizar: renderizarCliente },
        {
            chave: "resultado",
            titulo: "Resultado",
            renderizar: (registro) => {
                const motivo = SistemaUtils.obterMotivoGateway(registro);

                return (
                    <span className={styles.estado}>
                        <Carimbo {...SistemaUtils.obterCarimboGateway(registro)} />
                        {motivo ? <code className={styles.codigo}>{motivo}</code> : null}
                    </span>
                );
            },
        },
        {
            chave: "opcoes",
            titulo: "Opções",
            alinhamento: "direita",
            renderizar: (registro) => (
                <span className={styles.opcoes}>
                    <BotaoIcone
                        rotulo={`Ver os detalhes de ${SistemaUtils.ROTULOS_OPERACAO_GATEWAY[registro.operacao]}`}
                        onClick={() => setAberto(registro)}
                    >
                        <Eye size={18} aria-hidden="true" />
                    </BotaoIcone>
                </span>
            ),
        },
    ];

    return (
        <div className={styles.pagina}>
            <FiltroSituacao
                rotulo="Resultado da chamada"
                opcoes={SistemaUtils.OPCOES_SITUACAO_GATEWAY}
                valor={situacao}
                contagens={data?.contagens}
                aoMudar={mudarSituacao}
            />

            <Cartao semEspaco>
                <Tabela
                    legenda="Chamadas ao gateway de pagamento"
                    colunas={colunas}
                    registros={data?.data ?? []}
                    chaveRegistro={(registro) => registro.id}
                    total={data?.total ?? 0}
                    pagina={pagina.page}
                    porPagina={pagina.rows}
                    carregando={isPending || isFetching}
                    textoVazio={busca ? "Nenhuma chamada encontrada." : "Nenhuma chamada nesta situação."}
                    busca={busca}
                    ordenacao={{ coluna: "criado_em", direcao }}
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
                    titulo={SistemaUtils.ROTULOS_OPERACAO_GATEWAY[aberto.operacao]}
                    dados={[
                        { rotulo: "Provedor", valor: aberto.provedor },
                        { rotulo: "Cliente", valor: renderizarCliente(aberto) },
                        { rotulo: "Fatura", valor: aberto.fatura_descricao ?? "-" },
                        {
                            rotulo: "Id da cobrança",
                            valor: <code className={styles.codigo}>{aberto.provedor_cobranca_id ?? "-"}</code>,
                        },
                        { rotulo: "Quando", valor: formatarDataHora(aberto.criado_em) },
                        {
                            rotulo: "Chamada",
                            valor: (
                                <code className={styles.codigo}>
                                    {aberto.metodo} {aberto.caminho}
                                </code>
                            ),
                        },
                        { rotulo: "Resultado", valor: SistemaUtils.obterCarimboGateway(aberto).rotulo },
                        { rotulo: "Status HTTP", valor: aberto.status_http ?? "-" },
                        { rotulo: "Erro", valor: aberto.erro ?? "-" },
                        { rotulo: "Duração", valor: aberto.duracao_ms === null ? "-" : `${aberto.duracao_ms} ms` },
                    ]}
                    tituloConteudo="Enviado e recebido"
                    conteudo={{ enviado: aberto.enviado, recebido: aberto.recebido }}
                    aoFechar={() => setAberto(null)}
                />
            ) : null}
        </div>
    );
}
