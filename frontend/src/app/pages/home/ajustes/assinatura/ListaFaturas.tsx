import { type Fatura, formatarCentavos, StatusFatura } from "@fechadin/shared";
import { ExternalLink } from "lucide-react";
import { useState } from "react";

import Botao from "../../../../components/Botao";
import Carimbo from "../../../../components/Carimbo";
import Carregando from "../../../../components/Carregando";
import Folha from "../../../../components/Folha";
import Paginacao from "../../../../components/Paginacao";
import { useFaturas } from "../../../../queries/assinatura.queries";
import styles from "../../../../styles/ListaFaturas.module.css";
import * as AssinaturaUtils from "./AssinaturaUtils";

const FATURAS_POR_PAGINA = 10;

export default function ListaFaturas({ agora, aoPagar }: { agora: Date; aoPagar: (fatura: Fatura) => void }) {
    const [pagina, setPagina] = useState(1);
    const { data, isError, isPlaceholderData, refetch } = useFaturas({ page: pagina, rows: FATURAS_POR_PAGINA });

    if (!data) {
        return (
            <Folha titulo="Faturas" ordem={4}>
                {isError ? (
                    <div className={styles.erro} role="alert">
                        <p>Não foi possível carregar as faturas.</p>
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

    return (
        <Folha titulo="Faturas" ordem={4}>
            {data.total === 0 ? <p>Nenhuma fatura ainda. Quando você assinar um plano, elas ficam aqui.</p> : null}

            {data.data.length > 0 ? (
                <ul className={styles.lista}>
                    {data.data.map((fatura) => (
                        <li key={fatura.id}>
                            <div className={styles.texto}>
                                <strong>{fatura.descricao}</strong>
                                <span>{AssinaturaUtils.descreverFatura(fatura, agora)}</span>
                            </div>
                            <strong className={styles.valor}>{formatarCentavos(fatura.valor_centavos)}</strong>
                            <Carimbo {...AssinaturaUtils.obterCarimboFatura(fatura, agora)} />
                            {fatura.status === StatusFatura.PENDENTE ? (
                                <button
                                    type="button"
                                    aria-label={`Pagar: ${fatura.descricao}`}
                                    onClick={() => aoPagar(fatura)}
                                >
                                    Pagar
                                </button>
                            ) : fatura.status === StatusFatura.PAGA ? (
                                <a
                                    href={fatura.url_pagamento}
                                    target="_blank"
                                    rel="noreferrer"
                                    aria-label={`Comprovante: ${fatura.descricao}`}
                                >
                                    Comprovante
                                    <ExternalLink size={16} aria-hidden="true" />
                                </a>
                            ) : null}
                        </li>
                    ))}
                </ul>
            ) : null}

            <Paginacao
                rotulo="Páginas de faturas"
                resultado={data}
                atualizando={isPlaceholderData}
                aoMudarPagina={setPagina}
            />
        </Folha>
    );
}
