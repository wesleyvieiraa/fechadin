import { formatarCentavos, type ListaOrcamentos } from "@fechadin/shared";

import Paginacao from "../../../components/Paginacao";
import TabelaOrcamentos from "../../../components/TabelaOrcamentos";
import styles from "../../../styles/ListaOrcamentos.module.css";
import * as OrcamentosUtils from "./OrcamentosUtils";

type PropsResultadoLista = {
    resultado: ListaOrcamentos;
    /** `true` enquanto a página ou o filtro novo carrega e a lista mostra o resultado anterior. */
    atualizando: boolean;
    aoMudarPagina: (pagina: number) => void;
};

export default function ResultadoLista({ resultado, atualizando, aoMudarPagina }: PropsResultadoLista) {
    const { data: orcamentos, total, soma_centavos } = resultado;

    return (
        <div className={`${styles.resultado} ${atualizando ? styles.atualizando : ""}`} aria-busy={atualizando}>
            <p className={styles.contagem} role="status">
                <span>{OrcamentosUtils.descreverTotal(total)}</span>
                <strong>{formatarCentavos(soma_centavos)}</strong>
            </p>

            <TabelaOrcamentos orcamentos={orcamentos} />

            <Paginacao
                rotulo="Páginas de orçamentos"
                resultado={resultado}
                atualizando={atualizando}
                aoMudarPagina={aoMudarPagina}
            />
        </div>
    );
}
