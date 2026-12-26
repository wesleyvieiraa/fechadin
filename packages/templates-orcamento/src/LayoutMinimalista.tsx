/** @jsxRuntime automatic */
import { CampoOrcamento } from "@fechadin/shared";

import {
    Assinaturas,
    Condicoes,
    ContatoEmpresa,
    DadosCliente,
    Identificacao,
    ItensEmTabela,
    Logo,
    Totais,
} from "./partes";
import type { PropsLayout } from "./tipos";

export default function LayoutMinimalista({ conteudo, logoUrl, camposVisiveis, formato }: PropsLayout) {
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
                <div className="orc-detalhe" />
                <DadosCliente conteudo={conteudo} camposVisiveis={camposVisiveis} />
                <ItensEmTabela itens={conteudo.itens} formato={formato} />
                <Totais conteudo={conteudo} />
                <Condicoes conteudo={conteudo} camposVisiveis={camposVisiveis} />
                {camposVisiveis.includes(CampoOrcamento.ASSINATURA) ? <Assinaturas conteudo={conteudo} /> : null}
            </div>
        </>
    );
}
