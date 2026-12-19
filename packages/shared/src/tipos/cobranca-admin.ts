import type { CicloAssinatura } from "../enums/ciclo-assinatura";
import type { StatusAssinatura } from "../enums/status-assinatura";
import type { SituacaoAssinaturaAdmin, SituacaoFaturaAdmin } from "../esquemas/assinatura";
import type { Fatura } from "./assinatura";
import type { PaginaResultado } from "./listagem";

/** Linha da lista de assinaturas do admin. */
export type AssinaturaAdmin = {
    empresa_id: string;
    empresa_nome: string;
    email: string;
    plano_nome: string;
    ciclo: CicloAssinatura;
    status: StatusAssinatura;
    cortesia: boolean;
    bloqueio_manual: boolean;
    /** Por mês, com o preço personalizado e a anual por 1/12; 0 na cortesia. */
    mensalidade_centavos: number;
    preco_personalizado: boolean;
    /** Fim da cortesia, do período pago ou do teste; `null` sem prazo. */
    fim_acesso: string | null;
    /** Pedido de cancelamento que vale no fim do período pago. */
    cancelada_em: string | null;
};

export type ListaAssinaturasAdmin = PaginaResultado<AssinaturaAdmin> & {
    /** Quantas assinaturas há em cada situação, sem a busca. */
    contagens: Record<SituacaoAssinaturaAdmin, number>;
};

/** Linha da lista de faturas do admin; sem empresa quando a conta foi excluída. */
export type FaturaAdmin = Fatura & {
    empresa_id: string | null;
    empresa_nome: string | null;
};

export type ListaFaturasAdmin = PaginaResultado<FaturaAdmin> & {
    contagens: Record<SituacaoFaturaAdmin, number>;
    /** Somas, sem a busca, do que está em aberto e do que já venceu. */
    em_aberto_centavos: number;
    vencidas_centavos: number;
};
