import { PermissaoAdmin, type PerfilAcesso } from "@fechadin/shared";
import { Plus, Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router";

import Botao from "../../../components/Botao";
import BotaoIcone from "../../../components/BotaoIcone";
import Carimbo from "../../../components/Carimbo";
import Carregando from "../../../components/Carregando";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { useExcluirPerfil, usePerfis } from "../../../queries/acesso.queries";
import { usePode } from "../../../queries/autenticacao.queries";
import styles from "../../../styles/ListaPerfis.module.css";
import { confirmar } from "../../../utils/alerts";
import * as AcessosUtils from "./AcessosUtils";

export default function ListaPerfis() {
    const navegar = useNavigate();
    const pode = usePode();
    const { data: perfis, isPending, isError, refetch } = usePerfis();
    const excluirPerfil = useExcluirPerfil();

    if (isPending) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const excluir = async (perfil: PerfilAcesso) => {
        const confirmado = await confirmar({
            titulo: `Excluir ${perfil.nome}?`,
            mensagem: "O perfil some da lista. Não dá para desfazer.",
            textoConfirmar: "Excluir",
            destrutiva: true,
        });

        if (confirmado) {
            excluirPerfil.mutate(perfil.id);
        }
    };

    return (
        <Cartao
            titulo="Perfis de acesso"
            subtitulo="Cada perfil diz o que os administradores dele podem ver e fazer."
            semEspaco
            acoes={
                pode(PermissaoAdmin.PERFIS_CRIAR) ? (
                    <Botao onClick={() => navegar("/perfis-acesso/novo")}>
                        <Plus size={18} aria-hidden="true" />
                        Novo perfil
                    </Botao>
                ) : null
            }
        >
            <ul className={styles.lista}>
                {perfis.map((perfil) => (
                    <li key={perfil.id} className={styles.perfil}>
                        <Link to={`/perfis-acesso/${perfil.id}`} className={styles.dados}>
                            <span className={styles.nome}>
                                {perfil.nome}
                                {perfil.acesso_total ? <Carimbo rotulo="Acesso total" variante="marca" /> : null}
                            </span>
                            {perfil.descricao ? <span>{perfil.descricao}</span> : null}
                            <span className={styles.resumo}>{AcessosUtils.descreverPerfil(perfil)}</span>
                        </Link>

                        {pode(PermissaoAdmin.PERFIS_EXCLUIR) && !perfil.acesso_total ? (
                            <BotaoIcone
                                rotulo={
                                    perfil.quantidade_administradores > 0
                                        ? `${perfil.nome} está em uso`
                                        : `Excluir ${perfil.nome}`
                                }
                                variante="perigo"
                                disabled={perfil.quantidade_administradores > 0 || excluirPerfil.isPending}
                                onClick={() => void excluir(perfil)}
                            >
                                <Trash2 size={18} aria-hidden="true" />
                            </BotaoIcone>
                        ) : null}
                    </li>
                ))}
            </ul>
        </Cartao>
    );
}
