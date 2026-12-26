import { descreverCota, type FiltrosPlanos, PermissaoAdmin, type Plano } from "@fechadin/shared";
import { Archive, ArchiveRestore, Eye, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";

import Botao from "../../../components/Botao";
import BotaoIcone from "../../../components/BotaoIcone";
import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { useDebounce } from "../../../hooks/useDebounce";
import { usePode } from "../../../queries/autenticacao.queries";
import { useArquivarPlano, useListaPlanos } from "../../../queries/plano.queries";
import styles from "../../../styles/ListaPlanos.module.css";
import { confirmar } from "../../../utils/alerts";
import * as PlanosUtils from "./PlanosUtils";

const FILTROS_INICIAIS: Omit<FiltrosPlanos, "busca"> = {
    page: 1,
    rows: 15,
    ordenar_por: "preco",
    direcao: "asc",
    arquivados: false,
};

export default function ListaPlanos() {
    const navegar = useNavigate();
    const pode = usePode();
    const [busca, setBusca] = useState("");
    const [filtros, setFiltros] = useState(FILTROS_INICIAIS);
    const buscaEstavel = useDebounce(busca.trim());

    const {
        data: pagina,
        isPending,
        isFetching,
        isError,
        refetch,
    } = useListaPlanos({ ...filtros, busca: buscaEstavel });
    const arquivarPlano = useArquivarPlano();

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const alternarArquivado = async (plano: Plano) => {
        const arquivar = plano.arquivado_em === null;
        const confirmado = await confirmar({
            titulo: `${arquivar ? "Arquivar" : "Desarquivar"} ${plano.nome}?`,
            mensagem: arquivar
                ? "Ninguém mais consegue assinar este plano. Quem já assina continua nele."
                : "O plano volta a aceitar assinaturas.",
            textoConfirmar: arquivar ? "Arquivar" : "Desarquivar",
        });

        if (confirmado) {
            arquivarPlano.mutate({ planoId: plano.id, arquivar });
        }
    };

    const podeEditar = pode(PermissaoAdmin.PLANOS_EDITAR);

    const colunas: ColunaTabela<Plano>[] = [
        {
            chave: "nome",
            titulo: "Plano",
            ordenavel: true,
            renderizar: (plano) => (
                <span className={styles.nome}>
                    <b>{plano.nome}</b>
                    {plano.mais_vendido ? <Carimbo rotulo="Mais vendido" variante="alerta" /> : null}
                </span>
            ),
        },
        {
            chave: "preco",
            titulo: "Preço",
            ordenavel: true,
            renderizar: (plano) => PlanosUtils.descreverPreco(plano.versao_atual),
        },
        {
            chave: "cota",
            titulo: "Cota",
            renderizar: (plano) => descreverCota(plano.versao_atual),
        },
        {
            chave: "modulos",
            titulo: "Módulos",
            renderizar: (plano) => (
                <span className={styles.modulos}>{PlanosUtils.descreverModulos(plano.versao_atual)}</span>
            ),
        },
        { chave: "versao", titulo: "Versão", renderizar: (plano) => plano.versao_atual.numero },
        {
            chave: "opcoes",
            titulo: "Opções",
            alinhamento: "direita",
            renderizar: (plano) => (
                <span className={styles.opcoes}>
                    <BotaoIcone
                        rotulo={`${podeEditar ? "Editar" : "Ver"} ${plano.nome}`}
                        onClick={() => navegar(`/planos/${plano.id}`)}
                    >
                        {podeEditar ? <Pencil size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                    </BotaoIcone>
                    {pode(PermissaoAdmin.PLANOS_ARQUIVAR) ? (
                        <BotaoIcone
                            rotulo={`${plano.arquivado_em ? "Desarquivar" : "Arquivar"} ${plano.nome}`}
                            disabled={arquivarPlano.isPending}
                            onClick={() => void alternarArquivado(plano)}
                        >
                            {plano.arquivado_em ? (
                                <ArchiveRestore size={18} aria-hidden="true" />
                            ) : (
                                <Archive size={18} aria-hidden="true" />
                            )}
                        </BotaoIcone>
                    ) : null}
                </span>
            ),
        },
    ];

    return (
        <Cartao semEspaco>
            <Tabela
                legenda={filtros.arquivados ? "Planos arquivados" : "Planos ativos"}
                colunas={colunas}
                registros={pagina?.data ?? []}
                chaveRegistro={(plano) => plano.id}
                total={pagina?.total ?? 0}
                pagina={filtros.page}
                porPagina={filtros.rows}
                carregando={isPending || isFetching}
                textoVazio={
                    busca
                        ? "Nenhum plano com esse nome."
                        : filtros.arquivados
                          ? "Nenhum plano arquivado."
                          : "Nenhum plano ativo. Crie o primeiro."
                }
                busca={busca}
                ordenacao={{ coluna: filtros.ordenar_por, direcao: filtros.direcao }}
                acoesCabecalho={
                    <div className={styles.acoes}>
                        {pode(PermissaoAdmin.PLANOS_CRIAR) ? (
                            <Botao onClick={() => navegar("/planos/novo")}>
                                <Plus size={18} aria-hidden="true" />
                                Novo plano
                            </Botao>
                        ) : null}
                        <Botao
                            variante="texto"
                            onClick={() => setFiltros({ ...filtros, page: 1, arquivados: !filtros.arquivados })}
                        >
                            {filtros.arquivados ? "Ver ativos" : "Ver arquivados"}
                        </Botao>
                    </div>
                }
                aoBuscar={(texto) => {
                    setBusca(texto);
                    setFiltros({ ...filtros, page: 1 });
                }}
                aoOrdenar={({ coluna, direcao }) =>
                    setFiltros({ ...filtros, ordenar_por: coluna === "nome" ? "nome" : "preco", direcao })
                }
                aoMudarPagina={(page) => setFiltros({ ...filtros, page })}
                aoMudarPorPagina={(rows) => setFiltros({ ...filtros, page: 1, rows })}
                aoAtualizar={() => void refetch()}
            />
        </Cartao>
    );
}
