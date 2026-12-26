"use client";

import { formatarCentavos, listarItensPlano, type OpcoesCadastro } from "@fechadin/shared";
import Link from "next/link";
import { useEffect, useState } from "react";

import * as CadastroApi from "../../utils/cadastro.api";
import { LIMITE_PLANOS_PRONTOS, URL_CONTATO } from "../../utils/constantes";
import styles from "./Planos.module.css";

/** Os planos vêm da API, porque são editados no admin; sem resposta, fica só o Empresarial. */
type PropsPlanos = {
    titulo?: string;
};

export default function Planos({ titulo = "Planos" }: PropsPlanos) {
    const [opcoes, setOpcoes] = useState<OpcoesCadastro | null>(null);
    const [erro, setErro] = useState(false);

    useEffect(() => {
        CadastroApi.buscarOpcoes().then(setOpcoes, () => setErro(true));
    }, []);

    const diasTeste = opcoes?.dias_teste ?? 0;

    return (
        <section id="planos" className={styles.faixa}>
            <div className={styles.conteudo}>
                <div className={styles.cabecalho}>
                    <h2>{titulo}</h2>
                    <p>
                        Comece no grátis e mude quando precisar.
                        {diasTeste > 0
                            ? ` Os planos pagos têm ${diasTeste} ${diasTeste === 1 ? "dia" : "dias"} de teste.`
                            : null}
                    </p>
                </div>

                {!opcoes && !erro ? <p role="status">Carregando os planos...</p> : null}
                {erro ? <p role="status">Não deu para carregar os preços agora. Atualize a página.</p> : null}

                <div className={styles.planos}>
                    {opcoes?.planos.map((plano) => (
                        <article
                            key={plano.id}
                            className={`${styles.plano} ${plano.mais_vendido ? styles.maisVendido : ""}`}
                        >
                            <h3>{plano.nome}</h3>
                            {plano.mais_vendido ? <span className={styles.selo}>Mais vendido</span> : null}
                            <p className={styles.preco}>
                                {formatarCentavos(plano.preco_centavos)}
                                <span>/mês</span>
                            </p>
                            <ul>
                                {listarItensPlano(plano).map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                            <Link href={`/cadastro/?plano=${plano.id}`} className={styles.escolher}>
                                Escolher {plano.nome}
                            </Link>
                        </article>
                    ))}

                    <article className={`${styles.plano} ${styles.empresarial}`}>
                        <h3>Empresarial</h3>
                        <p className={styles.preco}>Sob medida</p>
                        <ul>
                            <li>Mais de {LIMITE_PLANOS_PRONTOS} orçamentos por mês</li>
                            <li>Cota e valor combinados com você</li>
                        </ul>
                        {URL_CONTATO ? (
                            <a href={URL_CONTATO} className={styles.escolher}>
                                Falar com a gente
                            </a>
                        ) : (
                            <span className={styles.aviso}>Em breve</span>
                        )}
                    </article>
                </div>
            </div>
        </section>
    );
}
