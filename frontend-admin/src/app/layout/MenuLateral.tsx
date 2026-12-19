import { ChevronRight, X } from "lucide-react";
import { useId, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";

import Logotipo from "../components/Logotipo";
import styles from "../styles/MenuLateral.module.css";
import { type ItemMenu, rotaAtiva } from "./MenuConfig";

type PropsGrupoMenu = {
    item: ItemMenu & { submenu: NonNullable<ItemMenu["submenu"]> };
    recolhido: boolean;
    aoNavegar: () => void;
    aoExpandir: () => void;
};

function GrupoMenu({ item, recolhido, aoNavegar, aoExpandir }: PropsGrupoMenu) {
    const { pathname } = useLocation();
    const [escolhaAberto, setEscolhaAberto] = useState<boolean | null>(null);
    const idSublista = useId();

    const ativo = item.submenu.some((pagina) => rotaAtiva(pathname, pagina.rota));
    const aberto = !recolhido && (escolhaAberto ?? ativo);
    const Icone = item.icone;

    const alternar = () => {
        if (recolhido) {
            aoExpandir();
        }

        setEscolhaAberto(!aberto);
    };

    return (
        <li>
            <button
                type="button"
                className={`${styles.link} ${aberto ? styles.grupoAberto : ""} ${recolhido && ativo ? styles.ativo : ""}`}
                aria-expanded={aberto}
                aria-controls={idSublista}
                aria-label={recolhido ? item.titulo : undefined}
                title={recolhido ? item.titulo : undefined}
                onClick={alternar}
            >
                <Icone size={20} aria-hidden="true" />
                <span className={styles.rotulo}>{item.titulo}</span>
                <ChevronRight className={styles.seta} size={16} aria-hidden="true" />
            </button>

            <ul id={idSublista} className={styles.sublista} hidden={!aberto}>
                {item.submenu.map((pagina) => (
                    <li key={pagina.rota}>
                        <NavLink
                            to={pagina.rota}
                            className={({ isActive }) => `${styles.sublink} ${isActive ? styles.ativo : ""}`}
                            onClick={aoNavegar}
                        >
                            {pagina.titulo}
                        </NavLink>
                    </li>
                ))}
            </ul>
        </li>
    );
}

type PropsMenuLateral = {
    itens: ItemMenu[];
    aberto: boolean;
    recolhido: boolean;
    aoFechar: () => void;
    aoExpandir: () => void;
};

export default function MenuLateral({ itens, aberto, recolhido, aoFechar, aoExpandir }: PropsMenuLateral) {
    return (
        <>
            <aside
                className={`${styles.menu} ${aberto ? styles.gavetaAberta : ""} ${recolhido ? styles.recolhido : ""}`}
            >
                <div className={styles.topo}>
                    <Link to="/" className={styles.marca} onClick={aoFechar}>
                        <Logotipo invertido somenteSimbolo={recolhido} />
                        <span className={styles.selo}>Admin</span>
                    </Link>

                    <button type="button" className={styles.fechar} aria-label="Fechar menu" onClick={aoFechar}>
                        <X size={20} aria-hidden="true" />
                    </button>
                </div>

                <nav aria-label="Menu principal">
                    <ul className={styles.lista}>
                        {itens.map((item) => {
                            if (item.submenu) {
                                return (
                                    <GrupoMenu
                                        key={item.titulo}
                                        item={item}
                                        recolhido={recolhido}
                                        aoNavegar={aoFechar}
                                        aoExpandir={aoExpandir}
                                    />
                                );
                            }

                            const Icone = item.icone;

                            return (
                                <li key={item.rota}>
                                    <NavLink
                                        to={item.rota}
                                        className={({ isActive }) => `${styles.link} ${isActive ? styles.ativo : ""}`}
                                        aria-label={recolhido ? item.titulo : undefined}
                                        title={recolhido ? item.titulo : undefined}
                                        onClick={aoFechar}
                                    >
                                        <Icone size={20} aria-hidden="true" />
                                        <span className={styles.rotulo}>{item.titulo}</span>
                                    </NavLink>
                                </li>
                            );
                        })}
                    </ul>
                </nav>
            </aside>

            {aberto ? <div className={styles.fundo} onClick={aoFechar} aria-hidden="true" /> : null}
        </>
    );
}
