import { ChaveFuncionalidade, type UsuarioLogado } from "@fechadin/shared";
import { CircleQuestionMark, FileText, House, LogOut, Plus, SlidersVertical, Tags, Users } from "lucide-react";
import { Link, NavLink } from "react-router";

import BotaoInstalar from "../../components/BotaoInstalar";
import BotaoTema from "../../components/BotaoTema";
import Logotipo from "../../components/Logotipo";
import { useResumoAtendimentos } from "../../queries/atendimento.queries";
import { useLogout } from "../../queries/autenticacao.queries";
import styles from "../../styles/MenuPrincipal.module.css";

const classeItem = ({ isActive }: { isActive: boolean }) => `${styles.item} ${isActive ? styles.ativo : ""}`;

type PropsMenuPrincipal = {
    usuario: UsuarioLogado;
    /** Esconde o menu no celular; a tela tem a própria seta de voltar. */
    telaInterna: boolean;
};

/**
 * No celular, cabeçalho em cima e navegação fixa embaixo; no computador, coluna lateral.
 * A ajuda e o catálogo só estão aqui no computador; no celular eles abrem pelos ajustes, que mostram o aviso de
 * resposta.
 */
export default function MenuPrincipal({ usuario, telaInterna }: PropsMenuPrincipal) {
    const logout = useLogout();
    const { data: resumoAtendimentos } = useResumoAtendimentos();
    const temCatalogo = usuario.funcionalidades.includes(ChaveFuncionalidade.CATALOGO_IA);
    const temResposta = (resumoAtendimentos?.nao_lidos ?? 0) > 0;

    return (
        <div className={`${styles.menu} ${telaInterna ? styles.interno : ""}`}>
            <header className={styles.cabecalho}>
                <Link to="/" className={styles.logo} aria-label="Início">
                    <Logotipo />
                </Link>
                <div className={styles.acoes}>
                    <BotaoInstalar />
                    <NavLink
                        to="/ajuda"
                        className={({ isActive }) => `${styles.ajuda} ${isActive ? styles.ativo : ""}`}
                    >
                        <CircleQuestionMark size={22} aria-hidden="true" />
                        Ajuda
                        {temResposta ? (
                            <span className={styles.aviso} role="img" aria-label="Nova resposta do suporte" />
                        ) : null}
                    </NavLink>
                    <BotaoTema />
                    <button
                        type="button"
                        className={styles.sair}
                        disabled={logout.isPending}
                        onClick={() => logout.mutate()}
                    >
                        <LogOut size={20} aria-hidden="true" />
                        Sair
                    </button>
                </div>
            </header>

            <nav className={styles.navegacao} aria-label="Navegação principal">
                <NavLink to="/" end className={classeItem}>
                    <House size={22} aria-hidden="true" />
                    Início
                </NavLink>
                <NavLink to="/orcamentos" className={classeItem}>
                    <FileText size={22} aria-hidden="true" />
                    Orçamentos
                </NavLink>
                <Link to="/orcamentos/novo" className={styles.novo}>
                    <Plus size={22} strokeWidth={2.5} aria-hidden="true" />
                    <span>Novo orçamento</span>
                </Link>
                <NavLink to="/clientes" className={classeItem}>
                    <Users size={22} aria-hidden="true" />
                    Clientes
                </NavLink>
                {temCatalogo ? (
                    <NavLink
                        to="/catalogo"
                        className={({ isActive }) => `${classeItem({ isActive })} ${styles.soComputador}`}
                    >
                        <Tags size={22} aria-hidden="true" />
                        Catálogo
                    </NavLink>
                ) : null}
                <NavLink to="/ajustes" className={classeItem}>
                    <SlidersVertical size={22} aria-hidden="true" />
                    Ajustes
                    {temResposta ? (
                        <span className={styles.avisoAjustes} role="img" aria-label="Nova resposta do suporte" />
                    ) : null}
                </NavLink>
            </nav>
        </div>
    );
}
