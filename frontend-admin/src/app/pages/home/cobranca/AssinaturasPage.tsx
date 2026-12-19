import {
    type AssinaturaAdmin,
    type FiltrosAssinaturasAdmin,
    formatarCentavos,
    NOMES_CICLO_ASSINATURA,
    SITUACOES_ASSINATURA_ADMIN,
} from "@fechadin/shared";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import BotaoIcone from "../../../components/BotaoIcone";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import FiltroSituacao from "../../../components/FiltroSituacao";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { useDebounce } from "../../../hooks/useDebounce";
import { useListaAssinaturas } from "../../../queries/cobranca.queries";
import styles from "../../../styles/Cobranca.module.css";
import CarimbosEmpresa from "../empresas/CarimbosEmpresa";
import * as CobrancaUtils from "./CobrancaUtils";

type Ordenacao = Pick<FiltrosAssinaturasAdmin, "ordenar_por" | "direcao">;

const COLUNAS_ORDENAVEIS: FiltrosAssinaturasAdmin["ordenar_por"][] = ["cliente", "mensalidade", "fim_acesso"];

export default function AssinaturasPage() {
    const navegar = useNavigate();
    const [parametros, setParametros] = useSearchParams();
    const situacao = CobrancaUtils.lerSituacao(parametros.get("situacao"), SITUACOES_ASSINATURA_ADMIN);
    const [busca, setBusca] = useState("");
    const [pagina, setPagina] = useState({ page: 1, rows: 15 });
    const [ordenacao, setOrdenacao] = useState<Ordenacao>({ ordenar_por: "cliente", direcao: "asc" });
    const buscaEstavel = useDebounce(busca.trim());

    const { data, isPending, isFetching, isError, refetch } = useListaAssinaturas({
        ...pagina,
        ...ordenacao,
        situacao,
        busca: buscaEstavel,
    });

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const colunas: ColunaTabela<AssinaturaAdmin>[] = [
        {
            chave: "cliente",
            titulo: "Cliente",
            ordenavel: true,
            renderizar: (assinatura) => (
                <>
                    <Link className={styles.linkCliente} to={`/empresas/${assinatura.empresa_id}`}>
                        {assinatura.empresa_nome}
                    </Link>
                    <br />
                    <span className={styles.apoio}>{assinatura.email}</span>
                </>
            ),
        },
        {
            chave: "plano",
            titulo: "Plano",
            renderizar: (assinatura) => (
                <>
                    {assinatura.plano_nome}
                    <br />
                    <span className={styles.apoio}>{NOMES_CICLO_ASSINATURA[assinatura.ciclo]}</span>
                </>
            ),
        },
        {
            chave: "status",
            titulo: "Status",
            renderizar: (assinatura) => (
                <CarimbosEmpresa
                    empresa={{
                        assinatura_status: assinatura.status,
                        cortesia: assinatura.cortesia,
                        bloqueio_manual: assinatura.bloqueio_manual,
                    }}
                />
            ),
        },
        {
            chave: "fim_acesso",
            titulo: "Prazo",
            ordenavel: true,
            renderizar: CobrancaUtils.descreverPrazo,
        },
        {
            chave: "mensalidade",
            titulo: "Por mês",
            ordenavel: true,
            alinhamento: "direita",
            renderizar: (assinatura) => (
                <>
                    <span className={styles.valor}>{formatarCentavos(assinatura.mensalidade_centavos)}</span>
                    {assinatura.preco_personalizado ? (
                        <>
                            <br />
                            <span className={styles.apoio}>Preço personalizado</span>
                        </>
                    ) : null}
                </>
            ),
        },
        {
            chave: "opcoes",
            titulo: "Opções",
            alinhamento: "direita",
            renderizar: (assinatura) => (
                <BotaoIcone
                    rotulo={`Abrir ${assinatura.empresa_nome}`}
                    onClick={() => navegar(`/empresas/${assinatura.empresa_id}`)}
                >
                    <ChevronRight size={18} aria-hidden="true" />
                </BotaoIcone>
            ),
        },
    ];

    return (
        <div className={styles.pagina}>
            <FiltroSituacao
                rotulo="Situação da assinatura"
                opcoes={CobrancaUtils.OPCOES_ASSINATURA}
                valor={situacao}
                contagens={data?.contagens}
                aoMudar={(valor) => {
                    setParametros(valor === "todas" ? {} : { situacao: valor });
                    setPagina({ ...pagina, page: 1 });
                }}
            />

            <Cartao semEspaco>
                <Tabela
                    legenda="Assinaturas"
                    colunas={colunas}
                    registros={data?.data ?? []}
                    chaveRegistro={(assinatura) => assinatura.empresa_id}
                    total={data?.total ?? 0}
                    pagina={pagina.page}
                    porPagina={pagina.rows}
                    carregando={isPending || isFetching}
                    textoVazio={busca ? "Nenhuma assinatura encontrada." : "Nenhuma assinatura nesta situação."}
                    busca={busca}
                    ordenacao={{ coluna: ordenacao.ordenar_por, direcao: ordenacao.direcao }}
                    aoBuscar={(texto) => {
                        setBusca(texto);
                        setPagina({ ...pagina, page: 1 });
                    }}
                    aoOrdenar={({ coluna, direcao }) => {
                        const ordenarPor = COLUNAS_ORDENAVEIS.find((chave) => chave === coluna) ?? "cliente";

                        setOrdenacao({ ordenar_por: ordenarPor, direcao });
                    }}
                    aoMudarPagina={(page) => setPagina({ ...pagina, page })}
                    aoMudarPorPagina={(rows) => setPagina({ page: 1, rows })}
                    aoAtualizar={() => void refetch()}
                />
            </Cartao>
        </div>
    );
}
