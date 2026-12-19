import { type AdministradorLogado, PermissaoAdmin } from "@fechadin/shared";
import { ChevronDown, LogOut, Menu } from "lucide-react";
import { Fragment } from "react";
import { useLocation } from "react-router";

import BotaoIcone from "../components/BotaoIcone";
import { useLogout } from "../queries/autenticacao.queries";
import styles from "../styles/Cabecalho.module.css";
import AvisoAlertas from "./AvisoAlertas";
import { buscarTrilha } from "./MenuConfig";

type PropsCabecalho = {
    usuario: AdministradorLogado;
    menuRecolhido: boolean;
    aoAlternarMenu: () => void;
};

export default function Cabecalho({ usuario, menuRecolhido, aoAlternarMenu }: PropsCabecalho) {
    const { pathname } = useLocation();
    const logout = useLogout();
    const trilha = buscarTrilha(pathname);

    return (
        <header className={styles.cabecalho}>
            <div className={styles.esquerda}>
                <BotaoIcone rotulo={menuRecolhido ? "Expandir menu" : "Recolher menu"} onClick={aoAlternarMenu}>
                    <Menu size={20} aria-hidden="true" />
                </BotaoIcone>

                <h1 className={styles.titulo}>
                    {trilha.map((parte, indice) => (
                        <Fragment key={parte}>
                            {indice > 0 ? (
                                <span className={styles.separador} aria-hidden="true">
                                    /
                                </span>
                            ) : null}
                            <span className={indice < trilha.length - 1 ? styles.grupo : undefined}>{parte}</span>
                        </Fragment>
                    ))}
                </h1>
            </div>

            <div className={styles.direita}>
                {usuario.permissoes.includes(PermissaoAdmin.ALERTAS_RECEBER) ? <AvisoAlertas /> : null}

                <details className={styles.conta}>
                    <summary className={styles.botaoConta}>
                        <span className={styles.avatar} aria-hidden="true">
                            {usuario.nome.charAt(0).toUpperCase()}
                        </span>
                        <span className={styles.nome}>{usuario.nome}</span>
                        <ChevronDown size={16} aria-hidden="true" />
                    </summary>

                    <div className={styles.cartaoConta}>
                        <p className={styles.emailConta}>{usuario.email}</p>
                        <button
                            type="button"
                            className={styles.itemConta}
                            disabled={logout.isPending}
                            onClick={() => logout.mutate()}
                        >
                            <LogOut size={18} aria-hidden="true" />
                            Sair
                        </button>
                    </div>
                </details>
            </div>
        </header>
    );
}
