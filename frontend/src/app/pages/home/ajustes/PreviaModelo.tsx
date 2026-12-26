import type { FormatoPdf } from "@fechadin/shared";
import { type AparenciaOrcamento, type ConteudoOrcamento, LayoutTemplate } from "@fechadin/shared";
import { calcularAlturaUtil, FAMILIAS_FONTE, MEDIDAS_FOLHA, TemplateOrcamento } from "@fechadin/templates-orcamento";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import styles from "../../../styles/PreviaModelo.module.css";
import * as AjustesUtils from "./AjustesUtils";

/** Repete na tela o que o `@page` faz no papel: folha inteira com a margem de baixo, marca d'água e rodapé. */
const montarEstilosFolha = (familia: string, formato: FormatoPdf): string => {
    const folha = MEDIDAS_FOLHA[formato];

    return `
:host { all: initial; display: block; box-sizing: border-box; width: ${folha.largura}mm; min-height: ${folha.altura}mm; padding-bottom: ${folha.margem_base}mm; }
.orc-marca-dagua { bottom: auto; height: ${calcularAlturaUtil(folha)}mm; }
.rodape { position: absolute; right: ${folha.margem_lateral}mm; bottom: 0; font: 400 9pt/${folha.margem_base}mm '${familia}', sans-serif; color: #66686f; }
`;
};

type PropsPreviaModelo = {
    conteudo: ConteudoOrcamento;
    aparencia: AparenciaOrcamento;
    comMarcaDagua: boolean;
    /** Formato que vai no WhatsApp: a prévia passa a mostrar ele quando a escolha muda. */
    formatoEnvio: FormatoPdf;
};

/**
 * Folha com o mesmo componente do PDF, em um dos dois formatos, reduzida para caber na largura. O shadow DOM impede que os
 * estilos da plataforma entrem no orçamento e que os do orçamento saiam dele.
 */
export default function PreviaModelo({ conteudo, aparencia, comMarcaDagua, formatoEnvio }: PropsPreviaModelo) {
    const [formato, setFormato] = useState(formatoEnvio);
    const [envioAnterior, setEnvioAnterior] = useState(formatoEnvio);
    const { largura, altura } = MEDIDAS_FOLHA[formato];
    const referenciaMoldura = useRef<HTMLDivElement>(null);
    const referenciaFolha = useRef<HTMLDivElement>(null);
    const [raiz, setRaiz] = useState<ShadowRoot | null>(null);
    const [medidas, setMedidas] = useState({ escala: 0, altura: 0, passouDaFolha: false });

    if (formatoEnvio !== envioAnterior) {
        setEnvioAnterior(formatoEnvio);
        setFormato(formatoEnvio);
    }

    useEffect(() => {
        const moldura = referenciaMoldura.current!;
        const folha = referenciaFolha.current!;

        const observador = new ResizeObserver(() => {
            const escala = moldura.clientWidth / folha.offsetWidth;

            setMedidas({
                escala,
                altura: folha.offsetHeight * escala,
                passouDaFolha: folha.offsetHeight > Math.ceil((folha.offsetWidth * altura) / largura) + 1,
            });
        });

        setRaiz(folha.shadowRoot ?? folha.attachShadow({ mode: "open" }));
        observador.observe(moldura);
        observador.observe(folha);

        return () => observador.disconnect();
    }, [altura, largura]);

    return (
        <section className={`${styles.previa} ds-entrada`} style={{ "--ordem": 2 }} aria-label="Prévia do PDF">
            <div className={styles.cabecalho}>
                <h2>Prévia do PDF</h2>
                <div className={styles.formatos} role="group" aria-label="Formato da prévia">
                    {AjustesUtils.FORMATOS.map(({ valor, rotulo }) => (
                        <button
                            key={valor}
                            type="button"
                            aria-pressed={formato === valor}
                            onClick={() => setFormato(valor)}
                        >
                            {rotulo}
                        </button>
                    ))}
                </div>
            </div>
            <div className={styles.mesa}>
                <div
                    ref={referenciaMoldura}
                    className={`${styles.moldura} ${styles[formato]}`}
                    style={{ height: medidas.altura || undefined, aspectRatio: `${largura} / ${altura}` }}
                    inert
                >
                    <div
                        ref={referenciaFolha}
                        className={styles.folha}
                        style={{ width: `${largura}mm`, transform: `scale(${medidas.escala})` }}
                    />
                </div>
            </div>
            <p>
                {aparencia.layout === LayoutTemplate.CATALOGO
                    ? "As fotos são as que você manda no WhatsApp com o pedido."
                    : "Cliente e itens são só um exemplo."}
            </p>
            {medidas.passouDaFolha ? (
                <p role="status">Com esse conteúdo passa de uma folha. No PDF, o resto vai para a página seguinte.</p>
            ) : null}

            {raiz
                ? createPortal(
                      <>
                          <style>{montarEstilosFolha(FAMILIAS_FONTE[aparencia.fonte], formato)}</style>
                          <TemplateOrcamento
                              conteudo={conteudo}
                              formato={formato}
                              aparencia={aparencia}
                              comMarcaDagua={comMarcaDagua}
                              imagens={AjustesUtils.FOTOS_EXEMPLO}
                          />
                          {medidas.passouDaFolha ? null : <span className="rodape">Página 1 de 1</span>}
                      </>,
                      raiz,
                  )
                : null}
        </section>
    );
}
