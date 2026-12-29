import {
    type DocumentoLegal as TipoDocumento,
    formatarDia,
    obterInicioDoDiaBrasilia,
    VERSOES_DOCUMENTO,
} from "@fechadin/shared";
import type { ReactNode } from "react";

import Cabecalho from "./Cabecalho";
import styles from "./DocumentoLegal.module.css";
import estilosPagina from "./Pagina.module.css";
import Rodape from "./Rodape";
import Topo from "./Topo";

type PropsDocumentoLegal = {
    documento: TipoDocumento;
    titulo: string;
    texto: string;
    children: ReactNode;
};

/** Página de um documento legal: topo, data da versão publicada e o texto. */
export default function DocumentoLegal({ documento, titulo, texto, children }: PropsDocumentoLegal) {
    const dataVersao = formatarDia(obterInicioDoDiaBrasilia(VERSOES_DOCUMENTO[documento]).toISOString());

    return (
        <>
            <Cabecalho />
            <main>
                <Topo titulo={titulo} texto={texto} trilha={[{ nome: titulo }]} />

                <section className={estilosPagina.secao}>
                    <div className={`${estilosPagina.texto} ${styles.corpo}`}>
                        <p>Versão de {dataVersao}.</p>

                        {children}
                    </div>
                </section>
            </main>
            <Rodape />
        </>
    );
}

type PropsTabela = {
    colunas: string[];
    /** Uma lista de células por linha; a primeira célula identifica a linha. */
    linhas: string[][];
};

export function TabelaDocumento({ colunas, linhas }: PropsTabela) {
    return (
        <div className={styles.tabela}>
            <table>
                <thead>
                    <tr>
                        {colunas.map((coluna) => (
                            <th key={coluna} scope="col">
                                {coluna}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {linhas.map((linha) => (
                        <tr key={linha[0]}>
                            {linha.map((celula, posicao) => (
                                <td key={colunas[posicao]}>{celula}</td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
