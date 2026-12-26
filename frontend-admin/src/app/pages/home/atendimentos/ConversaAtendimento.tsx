import { AutorAtendimento, type MensagemAtendimento } from "@fechadin/shared";

import styles from "../../../styles/ConversaAtendimento.module.css";
import { formatarDataHora } from "../../../utils/Utils";

/** Balões da conversa: o suporte à direita, a empresa à esquerda. */
export default function ConversaAtendimento({ mensagens }: { mensagens: MensagemAtendimento[] }) {
    return (
        <ol className={styles.conversa} aria-label="Conversa">
            {mensagens.map(({ id, autor, autor_nome, texto, anexos, criado_em }) => {
                const doSuporte = autor === AutorAtendimento.SUPORTE;

                return (
                    <li key={id} className={`${styles.mensagem} ${doSuporte ? styles.suporte : ""}`}>
                        <strong>
                            {autor_nome ?? "Conta excluída"}
                            {doSuporte ? " (suporte)" : ""}
                        </strong>
                        <p>{texto}</p>
                        {anexos.length > 0 ? (
                            <div className={styles.anexos}>
                                {anexos.map((anexo, i) => (
                                    <a key={anexo.id} href={anexo.url} target="_blank" rel="noreferrer">
                                        <img src={anexo.url} alt={`Abrir a imagem ${i + 1}`} loading="lazy" />
                                    </a>
                                ))}
                            </div>
                        ) : null}
                        <time dateTime={criado_em}>{formatarDataHora(criado_em)}</time>
                    </li>
                );
            })}
        </ol>
    );
}
