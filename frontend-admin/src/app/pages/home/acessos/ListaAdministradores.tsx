import { type Administrador, type FiltrosAdministradores, formatarDia, PermissaoAdmin } from "@fechadin/shared";
import { KeyRound, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";

import Botao from "../../../components/Botao";
import BotaoIcone from "../../../components/BotaoIcone";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { useDebounce } from "../../../hooks/useDebounce";
import { useExcluirAdministrador, useListaAdministradores, useRedefinir2fa } from "../../../queries/acesso.queries";
import { usePode, useUsuarioLogado } from "../../../queries/autenticacao.queries";
import styles from "../../../styles/ListaPlanos.module.css";
import { confirmar } from "../../../utils/alerts";
import * as AcessosUtils from "./AcessosUtils";
import ModalSegredo2fa from "./ModalSegredo2fa";

const FILTROS_INICIAIS: Omit<FiltrosAdministradores, "busca"> = {
    page: 1,
    rows: 15,
    ordenar_por: "nome",
    direcao: "asc",
};

export default function ListaAdministradores() {
    const navegar = useNavigate();
    const pode = usePode();
    const { data: usuario } = useUsuarioLogado();
    const [busca, setBusca] = useState("");
    const [filtros, setFiltros] = useState(FILTROS_INICIAIS);
    const buscaEstavel = useDebounce(busca.trim());

    const {
        data: pagina,
        isPending,
        isFetching,
        isError,
        refetch,
    } = useListaAdministradores({ ...filtros, busca: buscaEstavel });
    const redefinir2fa = useRedefinir2fa();
    const excluirAdministrador = useExcluirAdministrador();

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const trocar2fa = async ({ id, nome }: Administrador) => {
        const confirmado = await confirmar({
            titulo: `Trocar o código de acesso de ${nome}?`,
            mensagem: "O aplicativo autenticador atual para de funcionar e quem estiver usando a conta sai do painel.",
            textoConfirmar: "Trocar",
            destrutiva: true,
        });

        if (confirmado) {
            redefinir2fa.mutate(id);
        }
    };

    const excluir = async ({ id, nome }: Administrador) => {
        const confirmado = await confirmar({
            titulo: `Excluir ${nome}?`,
            mensagem: "A conta perde o acesso ao painel na hora. Não dá para desfazer.",
            textoConfirmar: "Excluir",
            destrutiva: true,
        });

        if (confirmado) {
            excluirAdministrador.mutate(id);
        }
    };

    const colunas: ColunaTabela<Administrador>[] = [
        {
            chave: "nome",
            titulo: "Administrador",
            ordenavel: true,
            renderizar: (administrador) => (
                <>
                    <b>{administrador.nome}</b>
                    {administrador.id === usuario?.id ? " (você)" : ""}
                    <br />
                    {administrador.email}
                </>
            ),
        },
        {
            chave: "perfil",
            titulo: "Perfil",
            renderizar: (administrador) => (
                <>
                    {administrador.perfil.nome}
                    <br />
                    <small>{AcessosUtils.descreverMudancas(administrador)}</small>
                </>
            ),
        },
        {
            chave: "criado_em",
            titulo: "Cadastro",
            ordenavel: true,
            renderizar: (administrador) => formatarDia(administrador.criado_em),
        },
        {
            chave: "opcoes",
            titulo: "Opções",
            alinhamento: "direita",
            renderizar: (administrador) => (
                <span className={styles.opcoes}>
                    {pode(PermissaoAdmin.ADMINISTRADORES_EDITAR) ? (
                        <>
                            <BotaoIcone
                                rotulo={`Editar ${administrador.nome}`}
                                onClick={() => navegar(`/administradores/${administrador.id}`)}
                            >
                                <Pencil size={18} aria-hidden="true" />
                            </BotaoIcone>
                            <BotaoIcone
                                rotulo={`Trocar o código de acesso de ${administrador.nome}`}
                                disabled={redefinir2fa.isPending}
                                onClick={() => void trocar2fa(administrador)}
                            >
                                <KeyRound size={18} aria-hidden="true" />
                            </BotaoIcone>
                        </>
                    ) : null}
                    {pode(PermissaoAdmin.ADMINISTRADORES_EXCLUIR) && administrador.id !== usuario?.id ? (
                        <BotaoIcone
                            rotulo={`Excluir ${administrador.nome}`}
                            variante="perigo"
                            disabled={excluirAdministrador.isPending}
                            onClick={() => void excluir(administrador)}
                        >
                            <Trash2 size={18} aria-hidden="true" />
                        </BotaoIcone>
                    ) : null}
                </span>
            ),
        },
    ];

    return (
        <Cartao semEspaco>
            <Tabela
                legenda="Administradores"
                colunas={colunas}
                registros={pagina?.data ?? []}
                chaveRegistro={({ id }) => id}
                total={pagina?.total ?? 0}
                pagina={filtros.page}
                porPagina={filtros.rows}
                carregando={isPending || isFetching}
                textoVazio="Nenhum administrador encontrado."
                busca={busca}
                ordenacao={{ coluna: filtros.ordenar_por, direcao: filtros.direcao }}
                acoesCabecalho={
                    pode(PermissaoAdmin.ADMINISTRADORES_CRIAR) ? (
                        <Botao onClick={() => navegar("/administradores/novo")}>
                            <Plus size={18} aria-hidden="true" />
                            Novo administrador
                        </Botao>
                    ) : null
                }
                aoBuscar={(texto) => {
                    setBusca(texto);
                    setFiltros({ ...filtros, page: 1 });
                }}
                aoOrdenar={({ coluna, direcao }) =>
                    setFiltros({ ...filtros, ordenar_por: coluna === "nome" ? "nome" : "criado_em", direcao })
                }
                aoMudarPagina={(page) => setFiltros({ ...filtros, page })}
                aoMudarPorPagina={(rows) => setFiltros({ ...filtros, page: 1, rows })}
                aoAtualizar={() => void refetch()}
            />

            {redefinir2fa.data ? <ModalSegredo2fa segredo={redefinir2fa.data} aoFechar={redefinir2fa.reset} /> : null}
        </Cartao>
    );
}
