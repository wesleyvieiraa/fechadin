import type { CicloAssinatura } from "../enums/ciclo-assinatura";
import type { TipoDesconto } from "../enums/tipo-desconto";
import type { SituacaoCupom } from "../esquemas/cupom";
import type { PaginaResultado } from "./listagem";

export type Cupom = {
    id: string;
    codigo: string;
    descricao: string;
    tipo_desconto: TipoDesconto;
    /** Percentual (1 a 100) ou centavos, conforme `tipo_desconto`. */
    valor_desconto: number;
    /** `null`: vale em todas as faturas. */
    quantidade_faturas: number | null;
    /** Último dia para usar, "2026-12-31"; `null` sem prazo. */
    valido_ate: string | null;
    limite_usos: number | null;
    /** Vazio: vale para todos os planos. */
    plano_ids: string[];
    /** `null`: vale no mensal e no anual. */
    ciclo: CicloAssinatura | null;
    ativo: boolean;
    usos: number;
    situacao: SituacaoCupom;
    criado_em: string;
};

export type ListaCupons = PaginaResultado<Cupom> & {
    /** Quantos cupons há em cada situação, sem a busca. */
    contagens: Record<SituacaoCupom | "todas", number>;
};

/** Empresa que usou o cupom. */
export type UsoCupom = {
    id: string;
    /** `null` quando a conta foi excluída. */
    empresa_id: string | null;
    empresa_nome: string | null;
    /** O desconto ainda está na assinatura da empresa. */
    em_vigor: boolean;
    criado_em: string;
};

/** Cupom na assinatura da empresa. */
export type CupomAssinatura = {
    codigo: string;
    /** "20% de desconto nas 3 primeiras faturas". */
    descricao: string;
    /** Faturas que ainda saem com desconto; `null` em todas. */
    faturas_restantes: number | null;
};

export type PreviaCupom = {
    codigo: string;
    descricao: string;
    /** Valor do ciclo sem e com o desconto. */
    valor_cheio_centavos: number;
    valor_centavos: number;
};
