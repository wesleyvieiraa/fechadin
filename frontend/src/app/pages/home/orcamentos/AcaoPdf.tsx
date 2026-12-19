import type { Orcamento } from "@fechadin/shared";
import { FileText } from "lucide-react";
import { useEffect, useState } from "react";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import LinkBotao from "../../../components/LinkBotao";
import { useGerarPdf } from "../../../queries/orcamento.queries";
import styles from "../../../styles/AcaoPdf.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";

const ESPERA_MAXIMA_MS = 60_000;

type PropsAcaoPdf = { orcamento: Orcamento; variante?: "principal" | "secundario" };

/** Abre o PDF quando ele está pronto; antes disso mostra a espera e, se ela passar do limite, o botão de pedir de novo. */
export default function AcaoPdf({ orcamento, variante = "principal" }: PropsAcaoPdf) {
    const { pdf_url, conteudo } = orcamento;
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
            <LinkBotao variante={variante} urlExterna={pdf_url} className={`${styles.abrir} ds-entrada`}>
                <FileText size={20} aria-hidden="true" />
                Abrir PDF
            </LinkBotao>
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
