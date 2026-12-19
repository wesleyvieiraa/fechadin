import type { AdministradorLogado } from "@fechadin/shared";
import { type ReactNode, useEffect, useState } from "react";
import { useLocation } from "react-router";

import { useTempoRealAdmin } from "../queries/notificacao.queries";
import styles from "../styles/Layout.module.css";
import Cabecalho from "./Cabecalho";
import { filtrarMenu } from "./MenuConfig";
import MenuLateral from "./MenuLateral";

const CHAVE_MENU_RECOLHIDO = "admin-menu-recolhido";
const MEDIA_GAVETA = "(max-width: 991.98px)";

const lerMenuRecolhido = () => {
    try {
        return localStorage.getItem(CHAVE_MENU_RECOLHIDO) === "1";
    } catch {
        return false;
    }
};

const salvarMenuRecolhido = (recolhido: boolean) => {
    try {
        localStorage.setItem(CHAVE_MENU_RECOLHIDO, recolhido ? "1" : "0");
    } catch {
        // Sem armazenamento disponível a preferência vale só até recarregar a página.
    }
};

type PropsLayout = {
    usuario: AdministradorLogado;
    children: ReactNode;
};

/** Shell da área logada: menu lateral recolhível no desktop e em gaveta abaixo de 992px. */
export default function Layout({ usuario, children }: PropsLayout) {
    const { pathname } = useLocation();
    const [gavetaAberta, setGavetaAberta] = useState(false);
    const [recolhido, setRecolhido] = useState(lerMenuRecolhido);

    useTempoRealAdmin();

    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);

    useEffect(() => {
        if (!gavetaAberta) {
            return;
        }

        const fecharComEscape = (evento: KeyboardEvent) => {
            if (evento.key === "Escape") {
                setGavetaAberta(false);
            }
        };

        window.addEventListener("keydown", fecharComEscape);

        return () => window.removeEventListener("keydown", fecharComEscape);
    }, [gavetaAberta]);

    const definirRecolhido = (proximoEstado: boolean) => {
        setRecolhido(proximoEstado);
        salvarMenuRecolhido(proximoEstado);
    };

    const alternarMenu = () => {
        if (window.matchMedia(MEDIA_GAVETA).matches) {
            setGavetaAberta(true);

            return;
        }

        definirRecolhido(!recolhido);
    };

    return (
        <div className={styles.app}>
            <MenuLateral
                itens={filtrarMenu(usuario.permissoes)}
                aberto={gavetaAberta}
                recolhido={recolhido && !gavetaAberta}
                aoFechar={() => setGavetaAberta(false)}
                aoExpandir={() => definirRecolhido(false)}
            />

            <div className={styles.principal}>
                <Cabecalho usuario={usuario} menuRecolhido={recolhido} aoAlternarMenu={alternarMenu} />

                <main className={styles.conteudo}>{children}</main>
            </div>
        </div>
    );
}
