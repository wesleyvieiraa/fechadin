import { NOMES_TIPO_ATENDIMENTO, type ResumoAtendimento } from "@fechadin/shared";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

import Carimbo from "../../../components/Carimbo";
import styles from "../../../styles/LinhasAtendimentos.module.css";
import { STATUS_ATENDIMENTO } from "../../../utils/Types";
import { formatarMomento } from "../../../utils/Utils";
import { TIPOS } from "./AjudaUtils";

export default function LinhasAtendimentos({ atendimentos }: { atendimentos: ResumoAtendimento[] }) {
    return (
        <ul className={styles.linhas}>
            {atendimentos.map(({ id, tipo, status, assunto, nao_lido, ultima_mensagem_em }, i) => {
                const { Icone } = TIPOS[tipo];

                return (
                    <li key={id} className="ds-entrada" style={{ "--ordem": i }}>
                        <Link to={`/ajuda/${id}`} className={styles.linha}>
                            <span className={styles.icone}>
                                <Icone size={20} aria-hidden="true" />
                            </span>
                            <span className={styles.texto}>
                                <strong>{assunto}</strong>
                                <span>
                                    {NOMES_TIPO_ATENDIMENTO[tipo]} - {formatarMomento(ultima_mensagem_em)}
                                </span>
                                {nao_lido ? <span className={styles.novidade}>Nova resposta</span> : null}
                            </span>
                            <Carimbo {...STATUS_ATENDIMENTO[status]} />
                            <ChevronRight className={styles.seta} size={20} aria-hidden="true" />
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}
