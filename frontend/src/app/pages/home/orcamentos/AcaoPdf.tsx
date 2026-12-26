import type { Orcamento } from "@fechadin/shared";
import { FileText, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import LinkBotao from "../../../components/LinkBotao";
import { useGerarPdf } from "../../../queries/orcamento.queries";
import styles from "../../../styles/AcaoPdf.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";

const ESPERA_MAXIMA_MS = 60_000;

type PropsAcaoPdf = { orcamento: Orcamento; variante?: "principal" | "secundario" };

/** Abre o PDF para celular ou o A4 quando estão prontos; antes disso mostra a espera e, se ela passar do limite, o botão de pedir de novo. */
export default function AcaoPdf({ orcamento, variante = "principal" }: PropsAcaoPdf) {
    const { pdf_url, pdf_celular_url, conteudo } = orcamento;
    const gerarPdf = useGerarPdf(orcamento.id);
    const [inicioEspera, setInicioEspera] = useState(() => new Date(conteudo.emitido_em).getTime());
    const [demorou, setDemorou] = useState(false);

    useEffect(() => {
        if (pdf_url) {
            return;
        }

        const tempoRestante = Math.max(0, inicioEspera + ESPERA_MAXIMA_MS - Date.now());
        const espera = setTimeout(() => setDemorou(true), tempoRestante);

        return () => clearTimeout(espera);
    }, [pdf_url, inicioEspera]);

    const reiniciarEspera = () => {
        setInicioEspera(Date.now());
        setDemorou(false);
    };

    if (pdf_url) {
        return (
            <>
                {pdf_celular_url ? (
                    <LinkBotao
                        variante={variante}
                        urlExterna={pdf_celular_url}
                        className={`${styles.abrir} ds-entrada`}
                    >
                        <Smartphone size={20} aria-hidden="true" />
                        PDF para celular
                    </LinkBotao>
                ) : null}
                <LinkBotao
                    variante={pdf_celular_url ? "secundario" : variante}
                    urlExterna={pdf_url}
                    className={`${styles.abrir} ds-entrada`}
                >
                    <FileText size={20} aria-hidden="true" />
                    {pdf_celular_url ? "PDF em A4" : "Abrir PDF"}
                </LinkBotao>
            </>
        );
    }

    if (!demorou) {
        return (
            <p className={`${styles.gerando} ${styles[variante]}`} role="status">
                <span className={styles.giro} aria-hidden="true" />
                {variante === "principal" ? "Gerando o PDF com sua marca..." : "Gerando PDF"}
            </p>
        );
    }

    return (
        <div className={styles.falha}>
            <Aviso variante="alerta">
                {gerarPdf.isError
                    ? extrairMensagemErro(gerarPdf.error)
                    : "O PDF ainda não ficou pronto. O orçamento está salvo; peça o PDF de novo."}
            </Aviso>
            <Botao
                variante="secundario"
                carregando={gerarPdf.isPending}
                onClick={() => gerarPdf.mutate(undefined, { onSuccess: reiniciarEspera })}
            >
                Gerar PDF
            </Botao>
        </div>
    );
}
