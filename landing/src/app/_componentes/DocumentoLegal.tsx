import type { ReactNode } from "react";

import { DATA_DOCUMENTOS } from "../../conteudo/responsavel";
import Cabecalho from "./Cabecalho";
import styles from "./DocumentoLegal.module.css";
import estilosPagina from "./Pagina.module.css";
import Rodape from "./Rodape";
import Topo from "./Topo";

type PropsDocumentoLegal = {
    titulo: string;
    texto: string;
    children: ReactNode;
};

/** Página de um documento legal: topo, aviso de minuta com a data da versão e o texto. */
export default function DocumentoLegal({ titulo, texto, children }: PropsDocumentoLegal) {
    return (
        <>
            <Cabecalho />
            <main>
                <Topo titulo={titulo} texto={texto} trilha={[{ nome: titulo }]} />

                <section className={estilosPagina.secao}>
                    <div className={`${estilosPagina.texto} ${styles.corpo}`}>
                        <p className={estilosPagina.aviso}>
                            Minuta de {DATA_DOCUMENTOS}, usada na fase de testes. Ainda vai passar pela revisão de um
                            advogado e pode mudar.
                        </p>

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
