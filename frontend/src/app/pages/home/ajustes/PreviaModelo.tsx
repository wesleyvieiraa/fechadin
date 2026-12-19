import { type AparenciaOrcamento, type ConteudoOrcamento, LayoutTemplate } from "@fechadin/shared";
import { FAMILIAS_FONTE, TemplateOrcamento } from "@fechadin/templates-orcamento";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import styles from "../../../styles/PreviaModelo.module.css";
import * as AjustesUtils from "./AjustesUtils";

/** Repete na tela o que o `@page` faz no papel: folha inteira com a margem de baixo, marca d'água e rodapé. */
const montarEstilosFolha = (familia: string): string => `
:host { all: initial; display: block; box-sizing: border-box; width: 210mm; min-height: 297mm; padding-bottom: 16mm; }
.orc-marca-dagua { bottom: auto; height: 267mm; }
.rodape { position: absolute; right: 14mm; bottom: 0; font: 400 9pt/16mm '${familia}', sans-serif; color: #66686f; }
`;

const PROPORCAO_A4 = 297 / 210;

type PropsPreviaModelo = {
    conteudo: ConteudoOrcamento;
    aparencia: AparenciaOrcamento;
    comMarcaDagua: boolean;
};

/**
 * Folha A4 com o mesmo componente do PDF, reduzida para caber na largura. O shadow DOM impede que os
 * estilos da plataforma entrem no orçamento e que os do orçamento saiam dele.
 */
export default function PreviaModelo({ conteudo, aparencia, comMarcaDagua }: PropsPreviaModelo) {
    const referenciaMoldura = useRef<HTMLDivElement>(null);
    const referenciaFolha = useRef<HTMLDivElement>(null);
    const [raiz, setRaiz] = useState<ShadowRoot | null>(null);
    const [medidas, setMedidas] = useState({ escala: 0, altura: 0, passouDaFolha: false });

    useEffect(() => {
        const moldura = referenciaMoldura.current!;
        const folha = referenciaFolha.current!;

        const observador = new ResizeObserver(() => {
            const escala = moldura.clientWidth / folha.offsetWidth;

            setMedidas({
                escala,
                altura: folha.offsetHeight * escala,
                passouDaFolha: folha.offsetHeight > Math.ceil(folha.offsetWidth * PROPORCAO_A4) + 1,
            });
        });

        setRaiz(folha.shadowRoot ?? folha.attachShadow({ mode: "open" }));
        observador.observe(moldura);
        observador.observe(folha);

        return () => observador.disconnect();
    }, []);

    return (
        <section className={`${styles.previa} ds-entrada`} style={{ "--ordem": 2 }} aria-label="Prévia do PDF">
            <h2>Prévia do PDF</h2>
            <div className={styles.mesa}>
                <div
                    ref={referenciaMoldura}
                    className={styles.moldura}
                    style={{ height: medidas.altura || undefined }}
                    inert
                >
                    <div
                        ref={referenciaFolha}
                        className={styles.folha}
                        style={{ transform: `scale(${medidas.escala})` }}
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
                          <style>{montarEstilosFolha(FAMILIAS_FONTE[aparencia.fonte])}</style>
                          <TemplateOrcamento
                              conteudo={conteudo}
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
