import {
    FILTROS_FILA_FALHAS,
    type FiltroFilaFalhas,
    type FiltrosFalhas,
    type JobFalho,
    PermissaoAdmin,
} from "@fechadin/shared";
import { Eye, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";

import BotaoIcone from "../../../components/BotaoIcone";
import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import FiltroSituacao from "../../../components/FiltroSituacao";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { useDebounce } from "../../../hooks/useDebounce";
import { usePode } from "../../../queries/autenticacao.queries";
import { useListaFalhas, useReprocessarFalha } from "../../../queries/sistema.queries";
import styles from "../../../styles/Sistema.module.css";
import { alertaSucesso, confirmar } from "../../../utils/alerts";
import { formatarDataHora } from "../../../utils/Utils";
import ModalConteudo from "./ModalConteudo";
import * as SistemaUtils from "./SistemaUtils";

export default function FalhasSistema() {
    const pode = usePode();
    const [parametros, setParametros] = useSearchParams();
    const fila = SistemaUtils.lerFiltro(parametros.get("fila"), FILTROS_FILA_FALHAS);
    const [busca, setBusca] = useState("");
    const [pagina, setPagina] = useState({ page: 1, rows: 15 });
    const [direcao, setDirecao] = useState<FiltrosFalhas["direcao"]>("desc");
    const [aberta, setAberta] = useState<JobFalho | null>(null);
    const buscaEstavel = useDebounce(busca.trim());
    const reprocessarFalha = useReprocessarFalha();

    const { data, isPending, isFetching, isError, refetch } = useListaFalhas({
        ...pagina,
        direcao,
        ordenar_por: "falhou_em",
        fila,
        busca: buscaEstavel,
    });

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const mudarFila = (valor: FiltroFilaFalhas) => {
        setParametros(valor === "todas" ? {} : { fila: valor });
        setPagina({ ...pagina, page: 1 });
    };

    const reprocessar = async (job: JobFalho) => {
        const confirmado = await confirmar({
            titulo: "Tentar de novo?",
            mensagem: `O job ${job.nome} volta para a fila ${SistemaUtils.DESCRICOES_FILA[job.fila].nome} e roda outra vez.`,
            textoConfirmar: "Tentar de novo",
        });

        if (confirmado) {
            reprocessarFalha.mutate(
                { fila: job.fila, job_id: job.id },
                { onSuccess: () => alertaSucesso("O job voltou para a fila.") },
            );
        }
    };

    const colunas: ColunaTabela<JobFalho>[] = [
        {
            chave: "falhou_em",
            titulo: "Quando",
            ordenavel: true,
            renderizar: (job) => (
                <span className={styles.data}>{formatarDataHora(job.falhou_em ?? job.criado_em)}</span>
            ),
        },
        {
            chave: "job",
            titulo: "Job",
            renderizar: (job) => (
                <span className={styles.job}>
                    <Carimbo rotulo={SistemaUtils.DESCRICOES_FILA[job.fila].nome} />
                    <code className={styles.codigo}>{job.nome}</code>
                </span>
            ),
        },
        {
            chave: "motivo",
            titulo: "Motivo",
            renderizar: (job) => (
                <span className={styles.motivo} title={job.motivo}>
                    {SistemaUtils.resumirMotivo(job.motivo)}
                </span>
            ),
        },
        {
            chave: "empresa",
            titulo: "Cliente",
            renderizar: (job) =>
                job.empresa_id ? (
                    <Link className={styles.link} to={`/empresas/${job.empresa_id}`}>
                        Ver cliente
                    </Link>
                ) : (
                    <span className={styles.apoio}>-</span>
                ),
        },
        {
            chave: "opcoes",
            titulo: "Opções",
            alinhamento: "direita",
            renderizar: (job) => (
                <span className={styles.opcoes}>
                    <BotaoIcone rotulo={`Ver os detalhes de ${job.nome}`} onClick={() => setAberta(job)}>
                        <Eye size={18} aria-hidden="true" />
                    </BotaoIcone>
                    {pode(PermissaoAdmin.SISTEMA_REPROCESSAR) ? (
                        <BotaoIcone
                            rotulo={`Tentar ${job.nome} de novo`}
                            disabled={reprocessarFalha.isPending}
                            onClick={() => void reprocessar(job)}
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
                rotulo="Fila"
                opcoes={SistemaUtils.OPCOES_FILA}
                valor={fila}
                contagens={data?.contagens}
                aoMudar={mudarFila}
            />

            <Cartao semEspaco>
                <Tabela
                    legenda="Jobs com falha"
                    colunas={colunas}
                    registros={data?.data ?? []}
                    chaveRegistro={(job) => `${job.fila}-${job.id}`}
                    total={data?.total ?? 0}
                    pagina={pagina.page}
                    porPagina={pagina.rows}
                    carregando={isPending || isFetching}
                    textoVazio={busca ? "Nenhuma falha encontrada." : "Nenhuma falha nesta fila."}
                    busca={busca}
                    ordenacao={{ coluna: "falhou_em", direcao }}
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

            {aberta ? (
                <ModalConteudo
                    titulo={aberta.nome}
                    dados={[
                        { rotulo: "Fila", valor: SistemaUtils.DESCRICOES_FILA[aberta.fila].nome },
                        { rotulo: "Id", valor: <code className={styles.codigo}>{aberta.id}</code> },
                        { rotulo: "Criado em", valor: formatarDataHora(aberta.criado_em) },
                        { rotulo: "Falhou em", valor: aberta.falhou_em ? formatarDataHora(aberta.falhou_em) : "-" },
                        { rotulo: "Tentativas", valor: aberta.tentativas },
                    ]}
                    tituloConteudo="Motivo e dados"
                    conteudo={{ motivo: aberta.motivo, dados: aberta.dados }}
                    aoFechar={() => setAberta(null)}
                />
            ) : null}
        </div>
    );
}
