import { type Cupom, descreverCupom, type FiltrosCupons, PermissaoAdmin } from "@fechadin/shared";
import { Eye, Pencil, Plus, Power, PowerOff, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import Botao from "../../../components/Botao";
import BotaoIcone from "../../../components/BotaoIcone";
import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import FiltroSituacao from "../../../components/FiltroSituacao";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { useDebounce } from "../../../hooks/useDebounce";
import { usePode } from "../../../queries/autenticacao.queries";
import { useListaCupons } from "../../../queries/cupom.queries";
import styles from "../../../styles/Cupons.module.css";
import * as CuponsUtils from "./CuponsUtils";
import { useAcoesCupom } from "./useAcoesCupom";

type Ordenacao = Pick<FiltrosCupons, "ordenar_por" | "direcao">;

const COLUNAS_ORDENAVEIS: FiltrosCupons["ordenar_por"][] = ["codigo", "criado_em", "usos"];

export default function ListaCupons() {
    const navegar = useNavigate();
    const pode = usePode();
    const [parametros, setParametros] = useSearchParams();
    const situacao = CuponsUtils.lerSituacao(parametros.get("situacao"));
    const [busca, setBusca] = useState("");
    const [pagina, setPagina] = useState({ page: 1, rows: 15 });
    const [ordenacao, setOrdenacao] = useState<Ordenacao>({ ordenar_por: "criado_em", direcao: "desc" });
    const buscaEstavel = useDebounce(busca.trim());
    const { alternarAtivo, excluir, ocupado } = useAcoesCupom();

    const { data, isPending, isFetching, isError, refetch } = useListaCupons({
        ...pagina,
        ...ordenacao,
        situacao,
        busca: buscaEstavel,
    });

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const podeEditar = pode(PermissaoAdmin.CUPONS_EDITAR);

    const colunas: ColunaTabela<Cupom>[] = [
        {
            chave: "codigo",
            titulo: "Cupom",
            ordenavel: true,
            renderizar: (cupom) => (
                <>
                    <b className={styles.codigo}>{cupom.codigo}</b>
                    {cupom.descricao ? (
                        <>
                            <br />
                            <span className={styles.apoio}>{cupom.descricao}</span>
                        </>
                    ) : null}
                </>
            ),
        },
        {
            chave: "desconto",
            titulo: "Desconto",
            renderizar: (cupom) => <span className={styles.desconto}>{descreverCupom(cupom)}</span>,
        },
        { chave: "validade", titulo: "Validade", renderizar: CuponsUtils.descreverValidade },
        {
            chave: "usos",
            titulo: "Usos",
            ordenavel: true,
            alinhamento: "direita",
            renderizar: (cupom) => <span className={styles.numero}>{CuponsUtils.descreverUsos(cupom)}</span>,
        },
        {
            chave: "situacao",
            titulo: "Situação",
            renderizar: (cupom) => <Carimbo {...CuponsUtils.CARIMBOS_SITUACAO[cupom.situacao]} />,
        },
        {
            chave: "opcoes",
            titulo: "Opções",
            alinhamento: "direita",
            renderizar: (cupom) => (
                <span className={styles.opcoes}>
                    <BotaoIcone
                        rotulo={`${podeEditar ? "Editar" : "Ver"} ${cupom.codigo}`}
                        onClick={() => navegar(`/cupons/${cupom.id}`)}
                    >
                        {podeEditar ? <Pencil size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                    </BotaoIcone>
                    {podeEditar ? (
                        <BotaoIcone
                            rotulo={`${cupom.ativo ? "Desativar" : "Ativar"} ${cupom.codigo}`}
                            disabled={ocupado}
                            onClick={() => void alternarAtivo(cupom)}
                        >
                            {cupom.ativo ? (
                                <PowerOff size={18} aria-hidden="true" />
                            ) : (
                                <Power size={18} aria-hidden="true" />
                            )}
                        </BotaoIcone>
                    ) : null}
                    {pode(PermissaoAdmin.CUPONS_EXCLUIR) && cupom.usos === 0 ? (
                        <BotaoIcone
                            rotulo={`Excluir ${cupom.codigo}`}
                            disabled={ocupado}
                            onClick={() => void excluir(cupom)}
                        >
                            <Trash2 size={18} aria-hidden="true" />
                        </BotaoIcone>
                    ) : null}
                </span>
            ),
        },
    ];

    return (
        <div className={styles.pagina}>
            <FiltroSituacao
                rotulo="Situação do cupom"
                opcoes={CuponsUtils.OPCOES_SITUACAO}
                valor={situacao}
                contagens={data?.contagens}
                aoMudar={(valor) => {
                    setParametros(valor === "todas" ? {} : { situacao: valor });
                    setPagina({ ...pagina, page: 1 });
                }}
            />

            <Cartao semEspaco>
                <Tabela
                    legenda="Cupons"
                    colunas={colunas}
                    registros={data?.data ?? []}
                    chaveRegistro={(cupom) => cupom.id}
                    total={data?.total ?? 0}
                    pagina={pagina.page}
                    porPagina={pagina.rows}
                    carregando={isPending || isFetching}
                    textoVazio={
                        busca
                            ? "Nenhum cupom com esse código ou descrição."
                            : situacao === "todas"
                              ? "Nenhum cupom ainda. Crie o primeiro."
                              : "Nenhum cupom nesta situação."
                    }
                    busca={busca}
                    ordenacao={{ coluna: ordenacao.ordenar_por, direcao: ordenacao.direcao }}
                    acoesCabecalho={
                        pode(PermissaoAdmin.CUPONS_CRIAR) ? (
                            <Botao onClick={() => navegar("/cupons/novo")}>
                                <Plus size={18} aria-hidden="true" />
                                Novo cupom
                            </Botao>
                        ) : null
                    }
                    aoBuscar={(texto) => {
                        setBusca(texto);
                        setPagina({ ...pagina, page: 1 });
                    }}
                    aoOrdenar={({ coluna, direcao }) => {
                        const ordenarPor = COLUNAS_ORDENAVEIS.find((chave) => chave === coluna) ?? "criado_em";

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
