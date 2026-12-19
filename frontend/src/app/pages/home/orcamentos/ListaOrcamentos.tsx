import { SituacaoOrcamento } from "@fechadin/shared";
import { Plus } from "lucide-react";
import { useState } from "react";

import CampoBusca from "../../../components/CampoBusca";
import ErroCarregamento from "../../../components/ErroCarregamento";
import EsqueletoOrcamentos from "../../../components/EsqueletoOrcamentos";
import LinkBotao from "../../../components/LinkBotao";
import TalaoVazio from "../../../components/TalaoVazio";
import { useDebounce } from "../../../hooks/useDebounce";
import { useListaOrcamentos } from "../../../queries/orcamento.queries";
import styles from "../../../styles/ListaOrcamentos.module.css";
import { SITUACOES_ORCAMENTO } from "../../../utils/Types";
import * as OrcamentosUtils from "./OrcamentosUtils";
import ResultadoLista from "./ResultadoLista";

export default function ListaOrcamentos() {
    const [busca, setBusca] = useState("");
    const [situacao, setSituacao] = useState<SituacaoOrcamento>(SituacaoOrcamento.TODOS);
    const [pagina, setPagina] = useState(1);
    const buscaEstavel = useDebounce(busca.trim());

    const {
        data: resultado,
        isPending,
        isError,
        isPlaceholderData,
        refetch,
    } = useListaOrcamentos({
        busca: buscaEstavel,
        situacao,
        direcao: "desc",
        page: pagina,
        rows: OrcamentosUtils.ORCAMENTOS_POR_PAGINA,
    });

    const semFiltro = !busca && !buscaEstavel && situacao === SituacaoOrcamento.TODOS;

    const buscar = (texto: string) => {
        setBusca(texto);
        setPagina(1);
    };

    const filtrar = (novaSituacao: SituacaoOrcamento) => {
        setSituacao(novaSituacao);
        setPagina(1);
    };

    const mudarPagina = (novaPagina: number) => {
        setPagina(novaPagina);
        window.scrollTo(0, 0);
    };

    const renderizarResultado = () => {
        if (isPending) {
            return <EsqueletoOrcamentos />;
        }

        if (isError) {
            return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
        }

        if (resultado.total === 0) {
            return (
                <p key={`${situacao}-${buscaEstavel}`} className={`${styles.semResultado} ds-entrada`} role="status">
                    {buscaEstavel
                        ? `Nenhum orçamento encontrado para "${buscaEstavel}". Confira a busca ou o filtro.`
                        : OrcamentosUtils.TEXTOS_SITUACAO_VAZIA[situacao]}
                </p>
            );
        }

        return <ResultadoLista resultado={resultado} atualizando={isPlaceholderData} aoMudarPagina={mudarPagina} />;
    };

    if (semFiltro && resultado?.total === 0 && !isPlaceholderData) {
        return (
            <>
                <div className={styles.cabecalho}>
                    <h1>Orçamentos</h1>
                </div>
                <TalaoVazio />
            </>
        );
    }

    return (
        <div className={styles.pagina}>
            <div className={styles.cabecalho}>
                <h1>Orçamentos</h1>
                <LinkBotao para="/orcamentos/novo" className={styles.novo}>
                    <Plus size={20} aria-hidden="true" />
                    Novo
                </LinkBotao>
            </div>

            <div className={styles.ferramentas}>
                <CampoBusca
                    rotulo="Buscar orçamento"
                    placeholder="Cliente, serviço ou número"
                    valor={busca}
                    aoMudar={buscar}
                    className={styles.busca}
                />

                <div className={styles.filtros} role="group" aria-label="Filtrar por situação">
                    {Object.values(SituacaoOrcamento).map((opcao) => (
                        <button
                            key={opcao}
                            type="button"
                            aria-pressed={opcao === situacao}
                            onClick={() => filtrar(opcao)}
                        >
                            {SITUACOES_ORCAMENTO[opcao].rotulo}{" "}
                            {resultado ? <span>{resultado.contagem[opcao]}</span> : null}
                        </button>
                    ))}
                </div>
            </div>

            {renderizarResultado()}
        </div>
    );
}
