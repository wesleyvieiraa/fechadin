import { PermissaoAdmin, type ResumoFila } from "@fechadin/shared";
import { ExternalLink, RefreshCw } from "lucide-react";
import { Link } from "react-router";

import BotaoIcone from "../../../components/BotaoIcone";
import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { usePode } from "../../../queries/autenticacao.queries";
import { useResumoFilas } from "../../../queries/sistema.queries";
import styles from "../../../styles/Sistema.module.css";
import { Constants } from "../../../utils/Constants";
import * as SistemaUtils from "./SistemaUtils";

const FORMATO_INTEIRO = new Intl.NumberFormat("pt-BR");

function CartaoFila({ resumo }: { resumo: ResumoFila }) {
    const { nome, descricao } = SistemaUtils.DESCRICOES_FILA[resumo.fila];
    const contagens = [
        { rotulo: "Aguardando", valor: resumo.aguardando },
        { rotulo: "Rodando", valor: resumo.ativos },
        { rotulo: "Agendados", valor: resumo.agendados },
    ];

    return (
        <article className={styles.cartaoFila}>
            <div className={styles.topoFila}>
                <div>
                    <h3 className={styles.nomeFila}>{nome}</h3>
                    <p className={styles.descricaoFila}>{descricao}</p>
                </div>
                {resumo.pausada ? <Carimbo rotulo="Pausada" variante="alerta" /> : null}
            </div>

            <dl className={styles.contagens}>
                {contagens.map(({ rotulo, valor }) => (
                    <div key={rotulo}>
                        <dt>{rotulo}</dt>
                        <dd>{FORMATO_INTEIRO.format(valor)}</dd>
                    </div>
                ))}
            </dl>

            {resumo.falhas > 0 ? (
                <Link className={styles.linkFalhas} to={`/sistema/falhas?fila=${resumo.fila}`}>
                    {resumo.falhas === 1 ? "1 falha" : `${FORMATO_INTEIRO.format(resumo.falhas)} falhas`}
                </Link>
            ) : (
                <span className={styles.semFalhas}>Sem falhas</span>
            )}
        </article>
    );
}

export default function FilasSistema() {
    const pode = usePode();
    const { data, isPending, isFetching, isError, refetch } = useResumoFilas();
    const modo = pode(PermissaoAdmin.SISTEMA_REPROCESSAR) ? "completo" : "leitura";
    const enderecoBullBoard = `${Constants.urlApi}/admin/sistema/bull-board/${modo}/`;

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    return (
        <div className={styles.pagina}>
            <Cartao
                titulo="Filas"
                subtitulo="Retrato do momento; atualize para ver de novo."
                acoes={
                    <BotaoIcone rotulo="Atualizar as filas" disabled={isFetching} onClick={() => void refetch()}>
                        <RefreshCw size={18} aria-hidden="true" className={isFetching ? styles.girando : undefined} />
                    </BotaoIcone>
                }
            >
                <div className={styles.gradeFilas} aria-busy={isPending}>
                    {isPending
                        ? Array.from({ length: 7 }, (_, i) => <div key={i} className={styles.esqueletoFila} />)
                        : data.map((resumo) => <CartaoFila key={resumo.fila} resumo={resumo} />)}
                </div>
            </Cartao>

            <Cartao
                titulo="Bull Board"
                subtitulo={
                    modo === "completo"
                        ? "Jobs de cada fila, com as ações de tentar de novo, promover e limpar."
                        : "Jobs de cada fila, só para consulta."
                }
                acoes={
                    <BotaoIcone
                        rotulo="Abrir o Bull Board em nova aba"
                        onClick={() => window.open(enderecoBullBoard, "_blank", "noopener,noreferrer")}
                    >
                        <ExternalLink size={18} aria-hidden="true" />
                    </BotaoIcone>
                }
                semEspaco
            >
                <iframe className={styles.bullBoard} src={enderecoBullBoard} title="Bull Board" />
            </Cartao>
        </div>
    );
}
