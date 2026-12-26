import type { RamoAtividade } from "../enums/ramo-atividade";
import type { Uf } from "../estados";

/** Dados da própria empresa, devolvidos por `GET /web/empresa`; `null` no que ainda não foi preenchido. */
export type DadosEmpresa = {
    nome: string;
    ramo: RamoAtividade;
    /** Ramo escrito pelo usuário, só com `ramo` igual a "outro"; `null` em contas antigas. */
    ramo_outro: string | null;
    /** WhatsApp da conta, no formato internacional só com dígitos. */
    wa_id: string;
    documento: string | null;
    /** Número nacional, só com dígitos. */
    telefone: string | null;
    email: string | null;
    cep: string | null;
    logradouro: string | null;
    numero: string | null;
    complemento: string | null;
    bairro: string | null;
    cidade: string | null;
    uf: Uf | null;
    cor_principal: string | null;
    /** URL temporária; peça de novo quando vencer. */
    logo_url: string | null;
    pagamento_padrao: string | null;
    parcelas_padrao: number | null;
    acrescimo_padrao_percentual: number | null;
    validade_padrao_dias: number | null;
    observacoes_padrao: string | null;
};

export type LogoEnviado = {
    logo_url: string;
    /** Cor mais presente no logo, `null` quando ele é preto, branco ou cinza. */
    cor_sugerida: string | null;
};
