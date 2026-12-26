/** @jsxRuntime automatic */
import { type AparenciaOrcamento, escolherCorTexto, type LayoutTemplate, NOME_PRODUTO } from "@fechadin/shared";
import type { CSSProperties, ReactElement } from "react";

import { montarEstilos } from "./estilos";
import { FAMILIAS_FONTE } from "./fontes";
import LayoutCatalogo from "./LayoutCatalogo";
import LayoutClassico from "./LayoutClassico";
import LayoutMinimalista from "./LayoutMinimalista";
import LayoutModerno from "./LayoutModerno";
import type { PropsLayout } from "./tipos";

const LAYOUTS: Record<LayoutTemplate, (props: PropsLayout) => ReactElement> = {
    moderno: LayoutModerno,
    classico: LayoutClassico,
    minimalista: LayoutMinimalista,
    catalogo: LayoutCatalogo,
};

type PropsTemplateOrcamento = Pick<PropsLayout, "conteudo" | "imagens" | "formato"> & {
    aparencia: AparenciaOrcamento;
    comMarcaDagua: boolean;
};

/** Orçamento completo, com a própria folha de estilo; o mesmo componente na tela e no PDF. */
export default function TemplateOrcamento({
    conteudo,
    imagens,
    formato,
    aparencia,
    comMarcaDagua,
}: PropsTemplateOrcamento) {
    const { layout, cor_principal, cor_secundaria, fonte, campos_visiveis, logo_url } = aparencia;
    const Layout = LAYOUTS[layout];
    const cores = {
        "--orc-cor": cor_principal,
        "--orc-sobre-cor": escolherCorTexto(cor_principal),
        ...(cor_secundaria && {
            "--orc-secundaria": cor_secundaria,
            "--orc-sobre-secundaria": escolherCorTexto(cor_secundaria),
        }),
    };

    return (
        <article className={`orc orc-${layout} orc-${formato}`} style={cores as CSSProperties} lang="pt-BR">
            <style dangerouslySetInnerHTML={{ __html: montarEstilos(FAMILIAS_FONTE[fonte], formato) }} />
            <Layout
                conteudo={conteudo}
                logoUrl={logo_url}
                camposVisiveis={campos_visiveis}
                imagens={imagens}
                formato={formato}
            />
            {comMarcaDagua ? (
                <>
                    <p className="orc-assinatura">Feito com {NOME_PRODUTO} - fechadin.com.br</p>
                    <div className="orc-marca-dagua" aria-hidden="true">
                        <span>{NOME_PRODUTO}</span>
                    </div>
                </>
            ) : null}
        </article>
    );
}
