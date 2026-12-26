/** @jsxRuntime automatic */
import { CampoOrcamento, formatarNumeroOrcamento } from "@fechadin/shared";

import { Assinaturas, Condicoes, ContatoEmpresa, DadosCliente, ItensEmTabela, Logo, Totais } from "./partes";
import type { PropsLayout } from "./tipos";

export default function LayoutClassico({ conteudo, logoUrl, camposVisiveis, formato }: PropsLayout) {
    return (
        <>
            <header className="orc-topo">
                {logoUrl ? <Logo logoUrl={logoUrl} /> : <p className="orc-empresa">{conteudo.empresa.nome}</p>}
                <div className="orc-ladodireito">
                    {logoUrl ? <p className="orc-destaque">{conteudo.empresa.nome}</p> : null}
                    <ContatoEmpresa empresa={conteudo.empresa} />
                </div>
            </header>
            <div className="orc-corpo">
                <h1 className="orc-numero">Orçamento {formatarNumeroOrcamento(conteudo.numero)}</h1>
                <DadosCliente conteudo={conteudo} camposVisiveis={camposVisiveis} />
                <ItensEmTabela itens={conteudo.itens} formato={formato} />
                <Totais conteudo={conteudo} />
                <Condicoes conteudo={conteudo} camposVisiveis={camposVisiveis} />
                {camposVisiveis.includes(CampoOrcamento.ASSINATURA) ? <Assinaturas conteudo={conteudo} /> : null}
            </div>
        </>
    );
}
