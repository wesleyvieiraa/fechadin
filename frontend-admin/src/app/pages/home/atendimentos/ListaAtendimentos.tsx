import {
    type FiltrosAtendimentosAdmin,
    NOMES_TIPO_ATENDIMENTO,
    type ResumoAtendimentoAdmin,
    SITUACOES_ATENDIMENTO_ADMIN,
    TIPOS_FILTRO_ATENDIMENTO,
} from "@fechadin/shared";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import BotaoIcone from "../../../components/BotaoIcone";
import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import FiltroSituacao from "../../../components/FiltroSituacao";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { useDebounce } from "../../../hooks/useDebounce";
import { useListaAtendimentos } from "../../../queries/atendimento.queries";
import styles from "../../../styles/Atendimentos.module.css";
import { formatarDataHora } from "../../../utils/Utils";
import * as AtendimentosUtils from "./AtendimentosUtils";

type Ordenacao = Pick<FiltrosAtendimentosAdmin, "ordenar_por" | "direcao">;

export default function ListaAtendimentos() {
    const navegar = useNavigate();
    const [parametros, setParametros] = useSearchParams();
    const situacao = AtendimentosUtils.lerFiltro(parametros.get("situacao"), SITUACOES_ATENDIMENTO_ADMIN);
    const tipo = AtendimentosUtils.lerFiltro(parametros.get("tipo"), TIPOS_FILTRO_ATENDIMENTO);
    const [busca, setBusca] = useState("");
    const [pagina, setPagina] = useState({ page: 1, rows: 15 });
    const [ordenacao, setOrdenacao] = useState<Ordenacao>({ ordenar_por: "ultima_mensagem_em", direcao: "desc" });
    const buscaEstavel = useDebounce(busca.trim());

    const { data, isPending, isFetching, isError, refetch } = useListaAtendimentos({
        ...pagina,
        ...ordenacao,
        situacao,
        tipo,
        busca: buscaEstavel,
    });

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const filtrar = (nome: "situacao" | "tipo", valor: string, valorPadrao: string) => {
        const novos = new URLSearchParams(parametros);

        if (valor === valorPadrao) {
            novos.delete(nome);
        } else {
            novos.set(nome, valor);
        }

        setParametros(novos);
        setPagina({ ...pagina, page: 1 });
    };

    const colunas: ColunaTabela<ResumoAtendimentoAdmin>[] = [
        {
            chave: "assunto",
            titulo: "Assunto",
            renderizar: (atendimento) => (
                <>
                    <Link className={styles.link} to={`/atendimentos/${atendimento.id}`}>
                        {atendimento.assunto}
                    </Link>
                    <br />
                    <span className={styles.apoio}>{atendimento.empresa_nome}</span>
                </>
            ),
        },
        {
            chave: "tipo",
            titulo: "Tipo",
            renderizar: (atendimento) => NOMES_TIPO_ATENDIMENTO[atendimento.tipo],
        },
        {
            chave: "status",
            titulo: "Situação",
            renderizar: (atendimento) => (
                <>
                    <Carimbo {...AtendimentosUtils.STATUS_ATENDIMENTO[atendimento.status]} />
                    {atendimento.aguardando_resposta ? (
                        <>
                            <br />
                            <span className={styles.aguardando}>Aguardando resposta</span>
                        </>
                    ) : null}
                </>
            ),
        },
        {
            chave: "ultima_mensagem_em",
            titulo: "Última mensagem",
            ordenavel: true,
            renderizar: (atendimento) => formatarDataHora(atendimento.ultima_mensagem_em),
        },
        {
            chave: "criado_em",
            titulo: "Aberto em",
            ordenavel: true,
            renderizar: (atendimento) => formatarDataHora(atendimento.criado_em),
        },
        {
            chave: "opcoes",
            titulo: "Opções",
            alinhamento: "direita",
            renderizar: (atendimento) => (
                <BotaoIcone
                    rotulo={`Abrir ${atendimento.assunto}`}
                    onClick={() => void navegar(`/atendimentos/${atendimento.id}`)}
                >
                    <ChevronRight size={18} aria-hidden="true" />
                </BotaoIcone>
            ),
        },
    ];

    const filtrado = busca !== "" || situacao !== "todas" || tipo !== "todos";

    return (
        <div className={styles.pagina}>
            <FiltroSituacao
                rotulo="Situação do atendimento"
                opcoes={AtendimentosUtils.OPCOES_SITUACAO}
                valor={situacao}
                contagens={data?.contagens}
                aoMudar={(valor) => filtrar("situacao", valor, "todas")}
            />
            <FiltroSituacao
                rotulo="Tipo do atendimento"
                opcoes={AtendimentosUtils.OPCOES_TIPO}
                valor={tipo}
                aoMudar={(valor) => filtrar("tipo", valor, "todos")}
            />

            <Cartao semEspaco>
                <Tabela
                    legenda="Atendimentos"
                    colunas={colunas}
                    registros={data?.data ?? []}
                    chaveRegistro={(atendimento) => atendimento.id}
                    total={data?.total ?? 0}
                    pagina={pagina.page}
                    porPagina={pagina.rows}
                    carregando={isPending || isFetching}
                    textoVazio={filtrado ? "Nenhum atendimento encontrado." : "Nenhum atendimento ainda."}
                    busca={busca}
                    ordenacao={{ coluna: ordenacao.ordenar_por, direcao: ordenacao.direcao }}
                    aoBuscar={(texto) => {
                        setBusca(texto);
                        setPagina({ ...pagina, page: 1 });
                    }}
                    aoOrdenar={({ coluna, direcao }) => {
                        setOrdenacao({
                            ordenar_por: coluna === "criado_em" ? "criado_em" : "ultima_mensagem_em",
                            direcao,
                        });
                    }}
                    aoMudarPagina={(page) => setPagina({ ...pagina, page })}
                    aoMudarPorPagina={(rows) => setPagina({ page: 1, rows })}
                    aoAtualizar={() => void refetch()}
                />
            </Cartao>
        </div>
    );
}
