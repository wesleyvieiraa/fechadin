import type { CampoOrcamento } from "../enums/campo-orcamento";
import type { FonteTemplate } from "../enums/fonte-template";
import type { LayoutTemplate } from "../enums/layout-template";
import type { SituacaoOrcamento } from "../enums/situacao-orcamento";
import type { StatusOrcamento } from "../enums/status-orcamento";
import type { TipoEventoOrcamento } from "../enums/tipo-evento-orcamento";
import type { CondicoesCobranca } from "../esquemas/cobranca";
import type { DadosItemOrcamento } from "../esquemas/orcamento";
import type { PagamentoOrcamento } from "./cobranca";
import type { PaginaResultado } from "./listagem";

export type ItemOrcamento = Omit<DadosItemOrcamento, "desconto_centavos"> & {
    /** Já descontado de `total_centavos`; ausente nas versões gravadas antes deste campo. */
    desconto_centavos?: number;
    total_centavos: number;
};

/** Condição a prazo calculada sobre o total do orçamento. */
export type ParcelamentoOrcamento = {
    parcelas: number;
    acrescimo_percentual: number;
    /** A diferença de centavos da divisão fica na última parcela. */
    valor_parcela_centavos: number;
    total_centavos: number;
};

/** JSON imutável de uma versão: tudo o que o cliente lê, com os totais já calculados. */
export type ConteudoOrcamento = {
    numero: number;
    versao: number;
    emitido_em: string;
    valido_ate: string;
    empresa: {
        nome: string;
        documento: string | null;
        telefone: string | null;
        email: string | null;
        endereco: string | null;
    };
    cliente: {
        nome: string;
        telefone: string | null;
        email: string | null;
        documento: string | null;
    };
    itens: ItemOrcamento[];
    subtotal_centavos: number;
    desconto_centavos: number;
    total_centavos: number;
    pagamento: string;
    /** `null` quando não há parcelamento; ausente nas versões gravadas antes deste campo. */
    parcelamento?: ParcelamentoOrcamento | null;
    /** Como cobrar pelo link; `null` ou ausente quando o pagamento é combinado por fora. */
    cobranca?: CondicoesCobranca | null;
    observacoes: string | null;
};

/** Escolhas visuais da empresa, já com a URL do logo pronta para uso. */
export type AparenciaOrcamento = {
    layout: LayoutTemplate;
    cor_principal: string;
    /** `null` usa os tons neutros do modelo. */
    cor_secundaria: string | null;
    fonte: FonteTemplate;
    campos_visiveis: CampoOrcamento[];
    logo_url: string | null;
};

/** Linha da lista de orçamentos. */
export type ResumoOrcamento = {
    id: string;
    numero: number;
    status: StatusOrcamento;
    cliente_nome: string;
    /** Descrição do primeiro item. */
    descricao: string;
    total_itens: number;
    total_centavos: number;
    criado_em: string;
};

export type ListaOrcamentos = PaginaResultado<ResumoOrcamento> & {
    /** Soma dos orçamentos da busca e da situação pedidas, em todas as páginas. */
    soma_centavos: number;
    /** Quantos orçamentos da busca há em cada situação. */
    contagem: Record<SituacaoOrcamento, number>;
};

export type EventoOrcamento = {
    id: string;
    tipo: TipoEventoOrcamento;
    /** Quem aprovou; `null` nos outros tipos. */
    nome: string | null;
    /** Texto do pedido de alteração ou, no pagamento, a etapa e o valor; `null` nos outros tipos. */
    mensagem: string | null;
    criado_em: string;
};

/** Cada edição cria uma; só a de maior número está no link que o cliente pode responder. */
export type VersaoOrcamento = {
    numero: number;
    total_centavos: number;
    /** URL temporária; `null` enquanto o PDF está sendo gerado. */
    pdf_url: string | null;
    criado_em: string;
};

export type Orcamento = {
    id: string;
    /** Cadastro ligado ao orçamento; `null` quando ele foi excluído. */
    cliente_id: string | null;
    status: StatusOrcamento;
    conteudo: ConteudoOrcamento;
    /** URL temporária; `null` enquanto o PDF está sendo gerado. */
    pdf_url: string | null;
    /** O mesmo orçamento na folha para celular; `null` também nas versões geradas antes de ela existir. */
    pdf_celular_url: string | null;
    /** Página em que o cliente aprova; `null` quando o plano não tem o link. */
    link_publico: string | null;
    /** Do mais antigo para o mais novo. */
    eventos: EventoOrcamento[];
    /** Da primeira para a atual. */
    versoes: VersaoOrcamento[];
    /** `null` antes da aprovação e quando não se paga pelo link. */
    pagamento: PagamentoOrcamento | null;
    criado_em: string;
};
