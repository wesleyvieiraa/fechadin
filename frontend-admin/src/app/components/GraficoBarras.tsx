import { useState } from "react";

import styles from "../styles/GraficoBarras.module.css";

const LINHAS_GRADE = 4;

export type BarraDia = {
    /** "2026-12-15". */
    dia: string;
    valor: number;
    /** Valores já formatados, na ordem de `colunas`; aparecem na dica e na tabela. */
    detalhes: string[];
};

type PropsGraficoBarras = {
    barras: BarraDia[];
    /** Títulos da tabela depois de "Dia", na ordem de `detalhes`. */
    colunas: string[];
    formatarEixo: (valor: number) => string;
    /** Contagens: o eixo só mostra números inteiros. */
    inteiro?: boolean;
    textoVazio?: string;
};

/** Teto redondo do eixo: 1, 2 ou 5 vezes uma potência de 10; com `inteiro`, múltiplo do número de linhas. */
const arredondarTeto = (maximo: number, inteiro: boolean) => {
    if (maximo <= 0) {
        return inteiro ? LINHAS_GRADE : 1;
    }

    const potencia = 10 ** Math.floor(Math.log10(maximo));
    const teto = [1, 2, 5, 10].map((fator) => fator * potencia).find((candidato) => candidato >= maximo)!;

    return inteiro ? Math.ceil(teto / LINHAS_GRADE) * LINHAS_GRADE : teto;
};

const formatarDiaCompleto = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}`;

/** Barras por dia com grade, dica no hover ou no foco e a mesma informação em tabela. */
export default function GraficoBarras({
    barras,
    colunas,
    formatarEixo,
    inteiro = false,
    textoVazio = "Sem dados no período.",
}: PropsGraficoBarras) {
    const [diaAtivo, setDiaAtivo] = useState<string | null>(null);

    if (barras.length === 0) {
        return <p className={styles.semDados}>{textoVazio}</p>;
    }

    const teto = arredondarTeto(Math.max(...barras.map((barra) => barra.valor)), inteiro);
    const ativa = barras.find((barra) => barra.dia === diaAtivo);
    const intervaloRotulo = barras.length > 16 ? 5 : 1;

    return (
        <figure className={styles.grafico}>
            <div className={styles.areaGrafico}>
                <div className={styles.eixoY} aria-hidden="true">
                    {Array.from({ length: LINHAS_GRADE + 1 }, (_, linha) => (
                        <span key={linha}>{formatarEixo((teto * (LINHAS_GRADE - linha)) / LINHAS_GRADE)}</span>
                    ))}
                </div>

                <div className={styles.plotagem} onMouseLeave={() => setDiaAtivo(null)}>
                    {Array.from({ length: LINHAS_GRADE + 1 }, (_, linha) => (
                        <span
                            key={linha}
                            className={styles.linhaGrade}
                            style={{ top: `${(linha * 100) / LINHAS_GRADE}%` }}
                            aria-hidden="true"
                        />
                    ))}

                    {barras.map((barra, indice) => (
                        <button
                            key={barra.dia}
                            type="button"
                            className={styles.coluna}
                            aria-label={`${formatarDiaCompleto(barra.dia)}: ${barra.detalhes.join(", ")}`}
                            data-ativo={barra.dia === diaAtivo}
                            onMouseEnter={() => setDiaAtivo(barra.dia)}
                            onFocus={() => setDiaAtivo(barra.dia)}
                            onBlur={() => setDiaAtivo(null)}
                        >
                            <span
                                className={styles.barra}
                                style={{ height: `${(barra.valor / teto) * 100}%` }}
                                data-vazia={barra.valor === 0}
                            />
                            {indice % intervaloRotulo === 0 || indice === barras.length - 1 ? (
                                <span className={styles.rotuloX} aria-hidden="true">
                                    {barra.dia.slice(8, 10)}
                                </span>
                            ) : null}
                        </button>
                    ))}

                    {ativa ? (
                        <div
                            className={styles.dica}
                            role="status"
                            style={{ left: `${((barras.indexOf(ativa) + 0.5) * 100) / barras.length}%` }}
                        >
                            <b>{formatarDiaCompleto(ativa.dia)}</b>
                            {ativa.detalhes.map((detalhe, indice) => (
                                <span key={colunas[indice]}>{detalhe}</span>
                            ))}
                        </div>
                    ) : null}
                </div>
            </div>

            <details className={styles.tabelaGrafico}>
                <summary>Ver em tabela</summary>
                <table>
                    <thead>
                        <tr>
                            <th scope="col">Dia</th>
                            {colunas.map((coluna) => (
                                <th key={coluna} scope="col">
                                    {coluna}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {barras.map((barra) => (
                            <tr key={barra.dia}>
                                <td>{formatarDiaCompleto(barra.dia)}</td>
                                {barra.detalhes.map((detalhe, indice) => (
                                    <td key={colunas[indice]}>{detalhe}</td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </details>
        </figure>
    );
}
