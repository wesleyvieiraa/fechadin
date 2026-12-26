import { LifeBuoy, Plus } from "lucide-react";
import { useState } from "react";

import ErroCarregamento from "../../../components/ErroCarregamento";
import EsqueletoOrcamentos from "../../../components/EsqueletoOrcamentos";
import LinkBotao from "../../../components/LinkBotao";
import Paginacao from "../../../components/Paginacao";
import { useListaAtendimentos } from "../../../queries/atendimento.queries";
import styles from "../../../styles/ListaAtendimentos.module.css";
import { ATENDIMENTOS_POR_PAGINA } from "./AjudaUtils";
import LinhasAtendimentos from "./LinhasAtendimentos";

export default function ListaAtendimentos() {
    const [pagina, setPagina] = useState(1);
    const {
        data: resultado,
        isPending,
        isError,
        isPlaceholderData,
        refetch,
    } = useListaAtendimentos({ page: pagina, rows: ATENDIMENTOS_POR_PAGINA });

    const vazia = resultado?.total === 0;

    const botaoNovo = (
        <LinkBotao para="/ajuda/novo" className={styles.novo}>
            <Plus size={20} aria-hidden="true" />
            Nova mensagem
        </LinkBotao>
    );

    const mudarPagina = (novaPagina: number) => {
        setPagina(novaPagina);
        window.scrollTo(0, 0);
    };

    const renderizarConteudo = () => {
        if (isPending) {
            return <EsqueletoOrcamentos linhas={3} texto="Buscando suas conversas..." />;
        }

        if (isError) {
            return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
        }

        if (vazia) {
            return (
                <section className={`${styles.vazio} ds-entrada`}>
                    <span className={styles.icone}>
                        <LifeBuoy size={36} aria-hidden="true" />
                    </span>
                    <h2>Fale com a gente</h2>
                    <p>Tire uma dúvida, conte um problema ou mande uma ideia. A resposta chega aqui e no seu e-mail.</p>
                    {botaoNovo}
                </section>
            );
        }

        return (
            <div className={isPlaceholderData ? styles.atualizando : styles.resultado} aria-busy={isPlaceholderData}>
                <LinhasAtendimentos atendimentos={resultado.data} />
                <Paginacao
                    rotulo="Páginas de conversas"
                    resultado={resultado}
                    atualizando={isPlaceholderData}
                    aoMudarPagina={mudarPagina}
                />
            </div>
        );
    };

    return (
        <div className={styles.pagina}>
            <div className={styles.cabecalho}>
                <h1>Ajuda</h1>
                {resultado && !vazia ? botaoNovo : null}
            </div>

            {renderizarConteudo()}
        </div>
    );
}
