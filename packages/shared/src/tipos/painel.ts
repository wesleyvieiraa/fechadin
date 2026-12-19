/** Métricas do mês corrente em Brasília, devolvidas por `GET /web/painel`. */
export type Painel = {
    /** Orçamentos que chegaram ao cliente pela primeira vez no mês. */
    total_enviados: number;
    /** Quantos dos `total_enviados` já foram aprovados. */
    total_enviados_aprovados: number;
    /** Aprovados ÷ enviados, em porcentagem inteira; `null` sem nenhum enviado. */
    taxa_fechamento: number | null;
    /** Soma do que foi aprovado no mês, mesmo enviado antes. */
    fechado_centavos: number;
    fechado_mes_anterior_centavos: number;
    /** `false` quando o plano não tem o link de aprovação, sem o qual as métricas não andam. */
    tem_link_aprovacao: boolean;
};
