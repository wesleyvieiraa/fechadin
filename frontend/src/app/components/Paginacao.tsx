import type { PaginaResultado } from "@fechadin/shared";
import { ChevronLeft, ChevronRight } from "lucide-react";

import styles from "../styles/Paginacao.module.css";
import Botao from "./Botao";

type PropsPaginacao = {
    rotulo: string;
    resultado: Omit<PaginaResultado<unknown>, "data">;
    /** Bloqueia os botões enquanto a página nova carrega. */
    atualizando: boolean;
    aoMudarPagina: (pagina: number) => void;
};

/** Não aparece quando tudo cabe em uma página. */
export default function Paginacao({ rotulo, resultado, atualizando, aoMudarPagina }: PropsPaginacao) {
    const { total, page, rows } = resultado;
    const totalPaginas = Math.ceil(total / rows);

    if (totalPaginas <= 1) {
        return null;
    }

    return (
        <nav className={styles.paginacao} aria-label={rotulo}>
            <Botao variante="secundario" disabled={atualizando || page <= 1} onClick={() => aoMudarPagina(page - 1)}>
                <ChevronLeft size={20} aria-hidden="true" />
                Anterior
            </Botao>
            <span>
                {page} de {totalPaginas}
            </span>
            <Botao
                variante="secundario"
                disabled={atualizando || page >= totalPaginas}
                onClick={() => aoMudarPagina(page + 1)}
            >
                Próxima
                <ChevronRight size={20} aria-hidden="true" />
            </Botao>
        </nav>
    );
}
