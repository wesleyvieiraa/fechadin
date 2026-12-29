import {
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    calcularDiasValidade,
    calcularTotalItem,
    type Cliente,
    CONDICOES_COBRANCA_INICIAIS,
    type ConteudoOrcamento,
    type CostumePagamento,
    type DadosEmpresa,
    type DadosItemOrcamento,
    type DadosOrcamento,
    type EtapaPagamento,
    formatarCentavos,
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

type PagamentoInicial = { costume: CostumePagamento | null; pode_cobrar: boolean };

/** Com `cobranca`, o texto e as parcelas saem dela, então os campos livres ficam vazios. */
const montarPagamentoInicial = ({ costume, pode_cobrar }: PagamentoInicial) => {
    const cobranca = costume ? costume.cobranca : pode_cobrar ? CONDICOES_COBRANCA_INICIAIS : null;

    return {
        cobranca,
        pagamento: cobranca ? "" : (costume?.pagamento ?? ""),
        parcelas: cobranca ? null : (costume?.parcelas ?? null),
        acrescimo_percentual: cobranca ? null : (costume?.acrescimo_percentual ?? null),
    };
};

export const montarValoresIniciais = (
    empresa: DadosEmpresa,
    pagamento: PagamentoInicial,
    cliente?: Cliente,
): DefaultValues<DadosOrcamento> => ({
    cliente: montarCliente(cliente),
    itens: [ITEM_VAZIO],
    desconto_centavos: 0,
    ...montarPagamentoInicial(pagamento),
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
    cobranca: conteudo.cobranca ?? null,
    pagamento: conteudo.cobranca ? "" : conteudo.pagamento,
    parcelas: conteudo.cobranca ? null : (conteudo.parcelamento?.parcelas ?? null),
    acrescimo_percentual: conteudo.cobranca ? null : (conteudo.parcelamento?.acrescimo_percentual ?? null),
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

/** Aviso de que uma etapa do pagamento está liberada no link. */
export const montarMensagemCobranca = (
    { cliente, numero, cobranca }: ConteudoOrcamento,
    { descricao, valor_centavos }: EtapaPagamento,
    link: string,
): string => {
    const [primeiroNome] = cliente.nome.split(" ");
    const etapa = cobranca && cobranca.etapas.length > 1 ? ` (${descricao})` : "";

    return [
        `Oi, ${primeiroNome}. O pagamento de ${formatarCentavos(valor_centavos)}${etapa} do orçamento ${formatarNumeroOrcamento(numero)} já está liberado:`,
        link,
        "É só abrir o link e escolher como pagar.",
    ].join("\n\n");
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
