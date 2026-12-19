import { type ReactNode, useEffect, useRef } from "react";

import LinkVoltar from "./LinkVoltar";
import styles from "../styles/TopoPagina.module.css";

type PropsTopoPagina = {
    titulo: string;
    /** Mostra o título na fonte e na cor do número do orçamento. */
    numerador?: boolean;
    /** Destino da seta; sem ele, a lista de orçamentos. */
    voltar?: { para: string; rotulo: string };
    children?: ReactNode;
};

const VOLTAR_PARA_LISTA = { para: "/orcamentos", rotulo: "Voltar para orçamentos" };

/** Seta de voltar e título; abre no topo, com o foco no título para o leitor de tela. */
export default function TopoPagina({
    titulo,
    numerador = false,
    voltar = VOLTAR_PARA_LISTA,
    children,
}: PropsTopoPagina) {
    const referenciaTitulo = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        window.scrollTo(0, 0);
        referenciaTitulo.current?.focus({ preventScroll: true });
    }, []);

    return (
        <header className={styles.topo}>
            <LinkVoltar {...voltar} className={styles.voltar} />
            <h1 ref={referenciaTitulo} tabIndex={-1} className={numerador ? styles.numerador : undefined}>
                {titulo}
            </h1>
            {children}
        </header>
    );
}
