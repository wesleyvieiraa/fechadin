import { SituacaoOrcamento } from "@fechadin/shared";
import { useState } from "react";

import ErroCarregamento from "../../../components/ErroCarregamento";
import EsqueletoOrcamentos from "../../../components/EsqueletoOrcamentos";
import Paginacao from "../../../components/Paginacao";
import TabelaOrcamentos from "../../../components/TabelaOrcamentos";
import { useListaOrcamentos } from "../../../queries/orcamento.queries";
import styles from "../../../styles/DetalhesCliente.module.css";
import { ORCAMENTOS_POR_PAGINA } from "./ClientesUtils";

/** Histórico do cliente, do mais novo para o mais antigo. */
export default function OrcamentosCliente({ clienteId }: { clienteId: string }) {
    const [pagina, setPagina] = useState(1);
    const {
        data: resultado,
        isPending,
        isPlaceholderData,
        refetch,
    } = useListaOrcamentos({
        cliente_id: clienteId,
        situacao: SituacaoOrcamento.TODOS,
        busca: "",
        direcao: "desc",
        page: pagina,
        rows: ORCAMENTOS_POR_PAGINA,
    });

    const renderizarResultado = () => {
        if (isPending) {
            return <EsqueletoOrcamentos linhas={2} />;
        }

        if (!resultado) {
            return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
        }

        if (resultado.total === 0) {
            return <p className={styles.semOrcamentos}>Nenhum orçamento para este cliente ainda.</p>;
        }

        return (
            <>
                <TabelaOrcamentos orcamentos={resultado.data} semCliente />
                <Paginacao
                    rotulo="Páginas de orçamentos"
                    resultado={resultado}
                    atualizando={isPlaceholderData}
                    aoMudarPagina={setPagina}
                />
            </>
        );
    };

    return (
        <section className={styles.orcamentos}>
            <h2>Orçamentos</h2>
            {renderizarResultado()}
        </section>
    );
}
