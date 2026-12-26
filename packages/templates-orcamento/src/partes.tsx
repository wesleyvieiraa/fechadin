/** @jsxRuntime automatic */
import {
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    calcularValorItem,
    CampoOrcamento,
    type ConteudoOrcamento,
    formatarCentavos,
    formatarDia,
    FormatoPdf,
    formatarNumeroOrcamento,
    formatarQuantidade,
    type ItemOrcamento,
    montarTextoPagamento,
} from "@fechadin/shared";

import type { PropsLayout } from "./tipos";

const rotularDocumento = (documento: string): string => {
    return `${documento.length === 11 ? "CPF" : "CNPJ"} ${aplicarMascaraDocumento(documento)}`;
};

export function Logo({ logoUrl }: { logoUrl: string | null }) {
    return logoUrl ? <img className="orc-logo" src={logoUrl} alt="" /> : null;
}

/** Documento, telefone, e-mail e endereço da empresa; só as linhas preenchidas. */
export function ContatoEmpresa({ empresa }: Pick<ConteudoOrcamento, "empresa">) {
    const linhas = [
        empresa.documento && rotularDocumento(empresa.documento),
        [empresa.telefone && aplicarMascaraTelefone(empresa.telefone), empresa.email].filter(Boolean).join(" · "),
        empresa.endereco,
    ].filter(Boolean);

    return (
        <div className="orc-contato">
            {linhas.map((linha) => (
                <p key={linha}>{linha}</p>
            ))}
        </div>
    );
}

export function Identificacao({ numero }: Pick<ConteudoOrcamento, "numero">) {
    return (
        <div className="orc-identificacao">
            <h1>Orçamento</h1>
            <p className="orc-numero">{formatarNumeroOrcamento(numero)}</p>
        </div>
    );
}

/** Cliente de um lado, datas do outro. */
export function DadosCliente({ conteudo, camposVisiveis }: Pick<PropsLayout, "conteudo" | "camposVisiveis">) {
    const { cliente, emitido_em, valido_ate } = conteudo;
    const contato = [
        camposVisiveis.includes(CampoOrcamento.DOCUMENTO_CLIENTE) &&
            cliente.documento &&
            rotularDocumento(cliente.documento),
        cliente.telefone && aplicarMascaraTelefone(cliente.telefone),
        cliente.email,
    ].filter(Boolean);

    return (
        <div className="orc-dados">
            <div>
                <p className="orc-rotulo">Para</p>
                <p className="orc-destaque">{cliente.nome}</p>
                <p>{contato.join(" · ")}</p>
            </div>
            <div className="orc-datas">
                <p>
                    <span className="orc-rotulo">Data</span> {formatarDia(emitido_em)}
                </p>
                {camposVisiveis.includes(CampoOrcamento.VALIDADE) ? (
                    <p>
                        <span className="orc-rotulo">Válido até</span> {formatarDia(valido_ate)}
                    </p>
                ) : null}
            </div>
        </div>
    );
}

const descreverDesconto = ({ desconto_centavos }: ItemOrcamento): string => {
    return desconto_centavos ? `desconto de ${formatarCentavos(desconto_centavos)}` : "";
};

const descreverConta = (item: ItemOrcamento): string => {
    const conta = `${formatarQuantidade(item.quantidade, item.unidade)} x ${formatarCentavos(item.valor_unitario_centavos)}`;

    return [conta, descreverDesconto(item)].filter(Boolean).join(" · ");
};

/** Total do item; com desconto, o valor cheio aparece antes, menor e riscado. */
function ValorItem({ item }: { item: ItemOrcamento }) {
    if (!item.desconto_centavos) {
        return formatarCentavos(item.total_centavos);
    }

    return (
        <>
            <s className="orc-valor-cheio">{formatarCentavos(calcularValorItem(item))}</s>{" "}
            <strong className="orc-valor-final">{formatarCentavos(item.total_centavos)}</strong>
        </>
    );
}

type PropsItens = { itens: ItemOrcamento[]; imagens?: PropsLayout["imagens"] };

/** Um bloco por item, com a foto ao lado quando `imagens` tem a posição dele. */
export function ItensEmBlocos({ itens, imagens = {} }: PropsItens) {
    return (
        <ul className="orc-itens">
            {itens.map((item, i) => (
                <li key={i} className="orc-item">
                    {imagens[i] ? <img className="orc-foto" src={imagens[i]} alt="" /> : null}
                    <div className="orc-item-texto">
                        <p className="orc-item-descricao">{item.descricao}</p>
                        <p className="orc-item-conta">{descreverConta(item)}</p>
                    </div>
                    <p className="orc-valor">
                        <ValorItem item={item} />
                    </p>
                </li>
            ))}
        </ul>
    );
}

type PropsItensEmTabela = { itens: ItemOrcamento[]; formato: FormatoPdf };

/** Na folha de celular as quatro colunas não cabem, e cada item vira um bloco. */
export function ItensEmTabela({ itens, formato }: PropsItensEmTabela) {
    if (formato === FormatoPdf.CELULAR) {
        return <ItensEmBlocos itens={itens} />;
    }

    return (
        <table className="orc-tabela">
            <thead>
                <tr>
                    <th>Descrição</th>
                    <th className="orc-valor">Qtd.</th>
                    <th className="orc-valor">Valor</th>
                    <th className="orc-valor">Total</th>
                </tr>
            </thead>
            <tbody>
                {itens.map((item, i) => (
                    <tr key={i}>
                        <td>
                            <p className="orc-item-descricao">{item.descricao}</p>
                            {item.desconto_centavos ? (
                                <p className="orc-item-conta">Com {descreverDesconto(item)}</p>
                            ) : null}
                        </td>
                        <td className="orc-valor">{formatarQuantidade(item.quantidade, item.unidade)}</td>
                        <td className="orc-valor">{formatarCentavos(item.valor_unitario_centavos)}</td>
                        <td className="orc-valor">
                            <ValorItem item={item} />
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

/** Subtotal e desconto só aparecem quando há desconto. */
export function Totais({ conteudo }: Pick<PropsLayout, "conteudo">) {
    const { subtotal_centavos, desconto_centavos, total_centavos } = conteudo;

    return (
        <dl className="orc-totais">
            {desconto_centavos > 0 ? (
                <>
                    <div>
                        <dt>Subtotal</dt>
                        <dd className="orc-valor">{formatarCentavos(subtotal_centavos)}</dd>
                    </div>
                    <div>
                        <dt>Desconto</dt>
                        <dd className="orc-valor">- {formatarCentavos(desconto_centavos)}</dd>
                    </div>
                </>
            ) : null}
            <div className="orc-total">
                <dt>Total</dt>
                <dd className="orc-valor">{formatarCentavos(total_centavos)}</dd>
            </div>
        </dl>
    );
}

/** Nada é desenhado quando as duas seções estão escondidas ou vazias. */
export function Condicoes({ conteudo, camposVisiveis }: Pick<PropsLayout, "conteudo" | "camposVisiveis">) {
    const secoes = [
        { campo: CampoOrcamento.PAGAMENTO, titulo: "Forma de pagamento", texto: montarTextoPagamento(conteudo) },
        { campo: CampoOrcamento.OBSERVACOES, titulo: "Observações", texto: conteudo.observacoes },
    ].filter(({ campo, texto }) => texto && camposVisiveis.includes(campo));

    if (secoes.length === 0) {
        return null;
    }

    return (
        <div className="orc-condicoes">
            {secoes.map(({ campo, titulo, texto }) => (
                <section key={campo}>
                    <h2 className="orc-rotulo">{titulo}</h2>
                    <p>{texto}</p>
                </section>
            ))}
        </div>
    );
}

/** Linhas para a empresa e o cliente assinarem à mão. */
export function Assinaturas({ conteudo }: Pick<PropsLayout, "conteudo">) {
    return (
        <div className="orc-assinaturas">
            {[conteudo.empresa.nome, conteudo.cliente.nome].map((nome, i) => (
                <p key={i}>{nome}</p>
            ))}
        </div>
    );
}
