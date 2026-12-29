import { formatarCentavos } from "@fechadin/shared";
import { useState } from "react";

import Botao from "../../../../components/Botao";
import Carimbo from "../../../../components/Carimbo";
import Carregando from "../../../../components/Carregando";
import Folha from "../../../../components/Folha";
import Paginacao from "../../../../components/Paginacao";
import { useTransferencias } from "../../../../queries/recebimento.queries";
import styles from "../../../../styles/RecebimentosAjustes.module.css";
import { STATUS_TRANSFERENCIA } from "../../../../utils/Types";
import { formatarMomento } from "../../../../utils/Utils";
import * as RecebimentosUtils from "./RecebimentosUtils";

const TRANSFERENCIAS_POR_PAGINA = 10;

export default function ListaTransferencias() {
    const [pagina, setPagina] = useState(1);
    const { data, isError, isPlaceholderData, refetch } = useTransferencias({
        page: pagina,
        rows: TRANSFERENCIAS_POR_PAGINA,
    });

    return (
        <Folha titulo="Transferências" ordem={1}>
            {data ? (
                <>
                    {data.total === 0 ? <p>Nenhuma transferência ainda.</p> : null}
                    {data.data.length > 0 ? (
                        <ul className={styles.linhas}>
                            {data.data.map((transferencia) => (
                                <li key={transferencia.id}>
                                    <span className={styles.texto}>
                                        <strong>{formatarCentavos(transferencia.valor_centavos)}</strong>
                                        <span>
                                            {RecebimentosUtils.descreverChave(transferencia)},{" "}
                                            {formatarMomento(transferencia.criado_em)}
                                        </span>
                                    </span>
                                    <Carimbo {...STATUS_TRANSFERENCIA[transferencia.status]} />
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    <Paginacao
                        rotulo="Páginas de transferências"
                        resultado={data}
                        atualizando={isPlaceholderData}
                        aoMudarPagina={setPagina}
                    />
                </>
            ) : isError ? (
                <div className={styles.falha} role="alert">
                    <p>Não foi possível carregar as transferências.</p>
                    <Botao variante="secundario" onClick={() => void refetch()}>
                        Tentar novamente
                    </Botao>
                </div>
            ) : (
                <Carregando />
            )}
        </Folha>
    );
}
