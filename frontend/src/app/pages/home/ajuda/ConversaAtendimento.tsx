import { AutorAtendimento, type MensagemAtendimento } from "@fechadin/shared";

import styles from "../../../styles/ConversaAtendimento.module.css";
import { formatarEnvio } from "./AjudaUtils";

/** Balões da conversa: a empresa à direita, o suporte à esquerda. */
export default function ConversaAtendimento({ mensagens }: { mensagens: MensagemAtendimento[] }) {
    return (
        <ol className={styles.conversa} aria-label="Conversa">
            {mensagens.map(({ id, autor, autor_nome, texto, anexos, criado_em }, i) => {
                const doSuporte = autor === AutorAtendimento.SUPORTE;

                return (
                    <li
                        key={id}
                        className={`${styles.mensagem} ${doSuporte ? styles.suporte : ""} ds-entrada`}
                        style={{ "--ordem": Math.min(i, 5) }}
                    >
                        <strong>{doSuporte ? "Suporte FechaDin" : (autor_nome ?? "Você")}</strong>
                        <p>{texto}</p>
                        {anexos.length > 0 ? (
                            <div className={styles.anexos}>
                                {anexos.map((anexo, posicao) => (
                                    <a key={anexo.id} href={anexo.url} target="_blank" rel="noreferrer">
                                        <img src={anexo.url} alt={`Abrir a imagem ${posicao + 1}`} loading="lazy" />
                                    </a>
                                ))}
                            </div>
                        ) : null}
                        <time dateTime={criado_em}>{formatarEnvio(criado_em)}</time>
                    </li>
                );
            })}
        </ol>
    );
}
