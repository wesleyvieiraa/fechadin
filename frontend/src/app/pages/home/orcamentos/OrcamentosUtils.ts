import {
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    calcularDiasValidade,
    calcularTotalItem,
    type Cliente,
    type ConteudoOrcamento,
    type DadosEmpresa,
    type DadosItemOrcamento,
    type DadosOrcamento,
    formatarNumeroOrcamento,
    SituacaoOrcamento,
} from "@fechadin/shared";
import type { DefaultValues } from "react-hook-form";

export const ORCAMENTOS_POR_PAGINA = 20;

/** O valor fica `null` até ser digitado, e o schema cobra o preenchimento. */
export const ITEM_VAZIO = {
    descricao: "",
    quantidade: 1,
    unidade: "",
    valor_unitario_centavos: null,
    desconto_centavos: null,
} as unknown as DadosItemOrcamento;

/** Contato no formato do formulário, com as máscaras. */
const montarCliente = (cliente?: ConteudoOrcamento["cliente"]): DadosOrcamento["cliente"] => ({
    nome: cliente?.nome ?? "",
    telefone: aplicarMascaraTelefone(cliente?.telefone ?? ""),
    email: cliente?.email ?? "",
    documento: aplicarMascaraDocumento(cliente?.documento ?? ""),
});

export const montarValoresIniciais = (empresa: DadosEmpresa, cliente?: Cliente): DefaultValues<DadosOrcamento> => ({
    cliente: montarCliente(cliente),
    itens: [ITEM_VAZIO],
    desconto_centavos: 0,
    pagamento: empresa.pagamento_padrao ?? "",
    parcelas: empresa.parcelas_padrao,
    acrescimo_percentual: empresa.acrescimo_padrao_percentual,
    validade_dias: empresa.validade_padrao_dias ?? undefined,
    observacoes: empresa.observacoes_padrao ?? "",
});

/** Valores da versão de volta ao formato do formulário, com a validade em dias. */
export const montarValoresEdicao = (conteudo: ConteudoOrcamento): DadosOrcamento => ({
    cliente: montarCliente(conteudo.cliente),
    itens: conteudo.itens.map(({ descricao, quantidade, unidade, valor_unitario_centavos, desconto_centavos }) => ({
        descricao,
        quantidade,
        unidade,
        valor_unitario_centavos,
        desconto_centavos: desconto_centavos || null,
    })),
    desconto_centavos: conteudo.desconto_centavos,
    pagamento: conteudo.pagamento,
    parcelas: conteudo.parcelamento?.parcelas ?? null,
    acrescimo_percentual: conteudo.parcelamento?.acrescimo_percentual ?? null,
    validade_dias: calcularDiasValidade(conteudo.emitido_em, conteudo.valido_ate),
    observacoes: conteudo.observacoes ?? "",
});

/** Total da linha durante o preenchimento; zero enquanto falta a quantidade ou o valor. */
export const calcularParcial = (item: DadosItemOrcamento): number => {
    return item.quantidade && item.valor_unitario_centavos ? calcularTotalItem(item) : 0;
};

/** Soma dos itens durante o preenchimento e o total já com o desconto geral. */
export const calcularTotais = (itens: DadosItemOrcamento[], descontoCentavos: number | null) => {
    const subtotal = itens.reduce((soma, item) => soma + calcularParcial(item), 0);

    return { subtotal_centavos: subtotal, total_centavos: Math.max(0, subtotal - (descontoCentavos ?? 0)) };
};

export const descreverTotal = (total: number): string => {
    return `${total.toLocaleString("pt-BR")} ${total === 1 ? "orçamento" : "orçamentos"}`;
};

export const TEXTOS_SITUACAO_VAZIA: Record<SituacaoOrcamento, string> = {
    [SituacaoOrcamento.TODOS]: "Nenhum orçamento ainda.",
    [SituacaoOrcamento.EM_ABERTO]: "Nenhum orçamento em aberto.",
    [SituacaoOrcamento.APROVADOS]: "Quando seu cliente aprovar, o orçamento aparece aqui.",
    [SituacaoOrcamento.PAGOS]: "Quando seu cliente pagar, o orçamento aparece aqui.",
    [SituacaoOrcamento.EXPIRADOS]: "Nenhum orçamento expirado.",
};

/** Texto que já vai escrito na conversa com o cliente. */
export const montarMensagemEnvio = ({ cliente, empresa, numero, versao }: ConteudoOrcamento, link: string): string => {
    const [primeiroNome] = cliente.nome.split(" ");

    const descricao = versao > 1 ? "orçamento atualizado" : "orçamento";

    return [
        `Oi, ${primeiroNome}. Aqui está o ${descricao} ${formatarNumeroOrcamento(numero)} de ${empresa.nome}:`,
        link,
        "Pela página você vê os detalhes, aprova ou pede alteração.",
    ].join("\n\n");
};
