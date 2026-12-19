import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, RefreshCw, Search } from "lucide-react";
import type { ReactNode } from "react";

import styles from "../styles/Tabela.module.css";
import BotaoIcone from "./BotaoIcone";

export type ColunaTabela<Registro> = {
    chave: string;
    titulo: string;
    ordenavel?: boolean;
    alinhamento?: "esquerda" | "direita";
    renderizar: (registro: Registro) => ReactNode;
};

export type OrdenacaoTabela = {
    coluna: string;
    direcao: "asc" | "desc";
};

const OPCOES_POR_PAGINA = [15, 25, 50];
const LINHAS_ESQUELETO = 5;

type PropsTabela<Registro> = {
    legenda: string;
    colunas: ColunaTabela<Registro>[];
    registros: Registro[];
    chaveRegistro: (registro: Registro) => string;
    /** Total, página e tamanho só valem com `aoMudarPagina`; sem ele, a tabela mostra tudo, sem rodapé. */
    total?: number;
    /** Página atual, começando em 1. */
    pagina?: number;
    porPagina?: number;
    carregando?: boolean;
    textoVazio?: string;
    busca?: string;
    ordenacao?: OrdenacaoTabela;
    acoesCabecalho?: ReactNode;
    /** Sem ele, a tabela não mostra o campo de busca. */
    aoBuscar?: (busca: string) => void;
    aoOrdenar?: (ordenacao: OrdenacaoTabela) => void;
    aoMudarPagina?: (pagina: number) => void;
    aoMudarPorPagina?: (porPagina: number) => void;
    /** Sem ele, sem o botão de atualizar; sem ações, busca nem atualizar, a tabela não tem cabeçalho. */
    aoAtualizar?: () => void;
};

/** Tabela controlada: busca, ordenação e paginação são estado de quem usa e parâmetros da consulta à API. */
export default function Tabela<Registro>({
    legenda,
    colunas,
    registros,
    chaveRegistro,
    total = registros.length,
    pagina = 1,
    porPagina = Math.max(1, registros.length),
    carregando = false,
    textoVazio = "Nenhum registro encontrado.",
    busca = "",
    ordenacao,
    acoesCabecalho,
    aoBuscar,
    aoOrdenar,
    aoMudarPagina,
    aoMudarPorPagina,
    aoAtualizar,
}: PropsTabela<Registro>) {
    const totalPaginas = Math.max(1, Math.ceil(total / porPagina));
    const primeiroRegistro = total === 0 ? 0 : (pagina - 1) * porPagina + 1;
    const ultimoRegistro = Math.min(pagina * porPagina, total);

    const renderizarTitulo = (coluna: ColunaTabela<Registro>) => {
        if (!coluna.ordenavel) {
            return coluna.titulo;
        }

        const ativa = ordenacao?.coluna === coluna.chave;
        const crescente = ativa && ordenacao.direcao === "asc";
        const IconeOrdem = !ativa ? ChevronsUpDown : crescente ? ArrowUp : ArrowDown;

        return (
            <button
                type="button"
                className={styles.ordenar}
                onClick={() => aoOrdenar?.({ coluna: coluna.chave, direcao: crescente ? "desc" : "asc" })}
            >
                {coluna.titulo}
                <IconeOrdem size={14} aria-hidden="true" />
            </button>
        );
    };

    const renderizarCorpo = () => {
        if (carregando) {
            return Array.from({ length: LINHAS_ESQUELETO }, (_, linha) => (
                <tr key={linha}>
                    {colunas.map((coluna) => (
                        <td key={coluna.chave}>
                            <span className={styles.esqueleto} />
                        </td>
                    ))}
                </tr>
            ));
        }

        if (registros.length === 0) {
            return (
                <tr>
                    <td className={styles.vazio} colSpan={colunas.length}>
                        {textoVazio}
                    </td>
                </tr>
            );
        }

        return registros.map((registro) => (
            <tr key={chaveRegistro(registro)}>
                {colunas.map((coluna) => (
                    <td key={coluna.chave} className={coluna.alinhamento === "direita" ? styles.direita : undefined}>
                        {coluna.renderizar(registro)}
                    </td>
                ))}
            </tr>
        ));
    };

    return (
        <div>
            {acoesCabecalho || aoBuscar || aoAtualizar ? (
                <div className={styles.cabecalho}>
                    {acoesCabecalho}

                    <div className={styles.ferramentas}>
                        {aoBuscar ? (
                            <label className={styles.busca}>
                                <Search size={18} aria-hidden="true" />
                                <input
                                    type="search"
                                    aria-label="Pesquisar"
                                    placeholder="Pesquisar"
                                    value={busca}
                                    onChange={(evento) => aoBuscar(evento.target.value)}
                                />
                            </label>
                        ) : null}

                        {aoAtualizar ? (
                            <BotaoIcone rotulo="Atualizar" disabled={carregando} onClick={aoAtualizar}>
                                <RefreshCw size={18} aria-hidden="true" />
                            </BotaoIcone>
                        ) : null}
                    </div>
                </div>
            ) : null}

            <div className={styles.rolagem} tabIndex={0} role="region" aria-label={legenda}>
                <table className={styles.tabela} aria-busy={carregando}>
                    <caption className={styles.legenda}>{legenda}</caption>
                    <thead>
                        <tr>
                            {colunas.map((coluna) => (
                                <th
                                    key={coluna.chave}
                                    scope="col"
                                    className={coluna.alinhamento === "direita" ? styles.direita : undefined}
                                    aria-sort={
                                        ordenacao?.coluna === coluna.chave
                                            ? ordenacao.direcao === "asc"
                                                ? "ascending"
                                                : "descending"
                                            : undefined
                                    }
                                >
                                    {renderizarTitulo(coluna)}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>{renderizarCorpo()}</tbody>
                </table>
            </div>

            {aoMudarPagina && aoMudarPorPagina ? (
                <div className={styles.rodape}>
                    <span className={styles.contagem}>
                        Mostrando {primeiroRegistro} a {ultimoRegistro} de {total}
                    </span>

                    <label className={styles.porPagina}>
                        Por página
                        <select value={porPagina} onChange={(evento) => aoMudarPorPagina(Number(evento.target.value))}>
                            {OPCOES_POR_PAGINA.map((opcao) => (
                                <option key={opcao} value={opcao}>
                                    {opcao}
                                </option>
                            ))}
                        </select>
                    </label>

                    <nav className={styles.paginacao} aria-label={`Paginação: ${legenda}`}>
                        <BotaoIcone
                            rotulo="Página anterior"
                            disabled={pagina <= 1}
                            onClick={() => aoMudarPagina(pagina - 1)}
                        >
                            <ChevronLeft size={18} aria-hidden="true" />
                        </BotaoIcone>
                        <span>
                            {pagina} de {totalPaginas}
                        </span>
                        <BotaoIcone
                            rotulo="Próxima página"
                            disabled={pagina >= totalPaginas}
                            onClick={() => aoMudarPagina(pagina + 1)}
                        >
                            <ChevronRight size={18} aria-hidden="true" />
                        </BotaoIcone>
                    </nav>
                </div>
            ) : null}
        </div>
    );
}
