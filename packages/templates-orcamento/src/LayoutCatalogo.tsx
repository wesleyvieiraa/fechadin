/** @jsxRuntime automatic */
import { CampoOrcamento } from "@fechadin/shared";

import {
    Assinaturas,
    Condicoes,
    ContatoEmpresa,
    DadosCliente,
    Identificacao,
    ItensEmBlocos,
    Logo,
    Totais,
} from "./partes";
import type { PropsLayout } from "./tipos";

export default function LayoutCatalogo({ conteudo, logoUrl, camposVisiveis, imagens }: PropsLayout) {
    return (
        <>
            <header className="orc-topo">
                <div className="orc-marca">
                    <Logo logoUrl={logoUrl} />
                    <div>
                        <p className="orc-empresa">{conteudo.empresa.nome}</p>
                        <ContatoEmpresa empresa={conteudo.empresa} />
                    </div>
                </div>
                <Identificacao numero={conteudo.numero} />
            </header>
            <div className="orc-corpo">
                <DadosCliente conteudo={conteudo} camposVisiveis={camposVisiveis} />
                <ItensEmBlocos itens={conteudo.itens} imagens={imagens} />
                <Totais conteudo={conteudo} />
                <Condicoes conteudo={conteudo} camposVisiveis={camposVisiveis} />
                {camposVisiveis.includes(CampoOrcamento.ASSINATURA) ? <Assinaturas conteudo={conteudo} /> : null}
            </div>
        </>
    );
}
