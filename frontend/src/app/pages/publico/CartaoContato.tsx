import {
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    type ConteudoPublico,
    formatarNumeroOrcamento,
} from "@fechadin/shared";
import { Download, Smartphone } from "lucide-react";

import LinkBotao from "../../components/LinkBotao";
import styles from "../../styles/CartaoContato.module.css";
import LinkDuvida from "./LinkDuvida";

type PropsCartaoContato = { conteudo: ConteudoPublico; pdfUrl: string | null; pdfCelularUrl: string | null };

/** Quem fez o orçamento, como falar com ele e o PDF. */
export default function CartaoContato({ conteudo, pdfUrl, pdfCelularUrl }: PropsCartaoContato) {
    const { nome, documento, telefone, email, endereco } = conteudo.empresa;
    const linhas = [
        documento && `${documento.length === 11 ? "CPF" : "CNPJ"} ${aplicarMascaraDocumento(documento)}`,
        [telefone && aplicarMascaraTelefone(telefone), email].filter(Boolean).join(" · "),
        endereco,
    ].filter(Boolean);

    return (
        <section className={`${styles.cartao} ds-entrada`} style={{ "--ordem": 3 }}>
            <div className={styles.empresa}>
                <h2>{nome}</h2>
                {linhas.map((linha) => (
                    <p key={linha}>{linha}</p>
                ))}
            </div>
            <div className={styles.acoes}>
                <LinkDuvida
                    telefone={telefone}
                    texto={`Oi. Tenho uma dúvida sobre o orçamento ${formatarNumeroOrcamento(conteudo.numero)}.`}
                />
                {pdfCelularUrl ? (
                    <LinkBotao variante="secundario" urlExterna={pdfCelularUrl} className={styles.baixar}>
                        <Smartphone size={18} aria-hidden="true" />
                        PDF para celular
                    </LinkBotao>
                ) : null}
                {pdfUrl ? (
                    <LinkBotao variante="secundario" urlExterna={pdfUrl} className={styles.baixar}>
                        <Download size={18} aria-hidden="true" />
                        {pdfCelularUrl ? "PDF em A4" : "Baixar PDF"}
                    </LinkBotao>
                ) : null}
            </div>
        </section>
    );
}
